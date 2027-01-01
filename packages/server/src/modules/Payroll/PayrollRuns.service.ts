import { Inject, Injectable } from '@nestjs/common';
import { Knex } from 'knex';
import { pick, sumBy } from 'lodash';
import * as moment from 'moment';
import { ServiceError } from '@/modules/Items/ServiceError';
import { TenantModelProxy } from '@/modules/System/models/TenantBaseModel';
import { TenancyContext } from '@/modules/Tenancy/TenancyContext.service';
import { UnitOfWork } from '@/modules/Tenancy/TenancyDB/UnitOfWork.service';
import { FinancialTransactionLocking } from '@/modules/TransactionsLocking/guards/FinancialTransactionLockingGuard';
import { calculatePayslip, round } from './calculatePayslip';
import {
  PayAmountsDto,
  PayrollPaymentDto,
  PayrollRatesDto,
} from './dtos/Payroll.dto';
import { toDay } from './Employees.service';
import { Employee } from './models/Employee.model';
import { PayrollPayment } from './models/PayrollPayment.model';
import { PayrollRate } from './models/PayrollRate.model';
import { PayrollRun } from './models/PayrollRun.model';
import {
  EmployeeSnapshot,
  Payslip,
  SNAPSHOT_FIELDS,
} from './models/Payslip.model';
import { PAYMENT_KINDS, PaymentKind, SdlMode } from './Payroll.types';
import { PayrollAccounts } from './PayrollAccounts.service';
import {
  getAmountsDue,
  PAYMENT_REFERENCE,
  PayrollLedger,
  RUN_REFERENCE,
} from './PayrollLedger.service';
import { BUILT_IN_RATES, findRates } from './payrollRates';

const AMOUNT_FIELDS = [
  'basicSalary',
  'gross',
  'taxable',
  'paye',
  'nssfEmployee',
  'nssfEmployer',
  'studentLoan',
  'otherDeductions',
  'sdl',
  'wcf',
  'net',
] as const;

const DUE_IN_NEXT_MONTH: Partial<Record<PaymentKind, number | 'end'>> = {
  paye: 7,
  sdl: 7,
  student_loan: 15,
  nssf: 'end',
  wcf: 'end',
};

/** The last day to pay, in the month after the payroll. */
export const getDueDate = (month: string, kind: PaymentKind): string | null => {
  const day = DUE_IN_NEXT_MONTH[kind];
  if (!day) return null;

  const next = moment(month).add(1, 'month');
  return toDay((day === 'end' ? next.endOf('month') : next.date(day)).toDate());
};

@Injectable()
export class PayrollRunsService {
  constructor(
    private readonly uow: UnitOfWork,
    private readonly ledger: PayrollLedger,
    private readonly accounts: PayrollAccounts,
    private readonly locking: FinancialTransactionLocking,
    private readonly tenancyContext: TenancyContext,

    @Inject(Employee.name)
    private readonly employeeModel: TenantModelProxy<typeof Employee>,

    @Inject(PayrollRun.name)
    private readonly runModel: TenantModelProxy<typeof PayrollRun>,

    @Inject(Payslip.name)
    private readonly payslipModel: TenantModelProxy<typeof Payslip>,

    @Inject(PayrollPayment.name)
    private readonly paymentModel: TenantModelProxy<typeof PayrollPayment>,

    @Inject(PayrollRate.name)
    private readonly rateModel: TenantModelProxy<typeof PayrollRate>,
  ) {}

  public async getRuns() {
    const runs = await this.runModel().query().orderBy('month', 'desc');
    const payslips = await this.payslipModel().query();
    const payments = await this.paymentModel().query();

    return runs.map((run) =>
      this.summarize(
        run,
        payslips.filter(({ payrollRunId }) => payrollRunId === run.id),
        payments.filter(({ payrollRunId }) => payrollRunId === run.id),
      ),
    );
  }

  public async getRun(id: number, trx?: Knex.Transaction) {
    const run = await this.runModel().query(trx).findById(id).throwIfNotFound();
    const payslips = await this.getPayslips(id, trx);
    const payments = await this.paymentModel()
      .query(trx)
      .where({ payrollRunId: id });

    return {
      ...this.summarize(run, payslips, payments),
      rates: run.rates,
      payslips: payslips.map((payslip) => ({
        ...payslip.toJSON(),
        ...Object.fromEntries(
          AMOUNT_FIELDS.map((field) => [field, Number(payslip[field])]),
        ),
      })),
    };
  }

  /** Starts the payroll of a month with everyone who works in it. */
  public async createRun(month: string) {
    const firstDay = `${month}-01`;
    const lastDay = toDay(moment(firstDay).endOf('month').toDate());
    const rates = findRates(firstDay, await this.getAllRates())?.rates;
    if (!rates) throw new ServiceError('PAYROLL_MONTH_TOO_OLD');

    const user = await this.tenancyContext.getSystemUser();

    return this.uow.withTransaction(async (trx: Knex.Transaction) => {
      if (await this.runModel().query(trx).findOne({ month: firstDay })) {
        throw new ServiceError('PAYROLL_MONTH_EXISTS');
      }
      const employees = await this.employeeModel()
        .query(trx)
        .where('startDate', '<=', lastDay)
        .where((query) =>
          query.whereNull('endDate').orWhere('endDate', '>=', firstDay),
        )
        .orderBy('fullName');
      if (employees.length === 0)
        throw new ServiceError('PAYROLL_NO_EMPLOYEES');

      const run = await this.runModel()
        .query(trx)
        .insertAndFetch({ month: firstDay, rates, userId: user.id });

      for (const employee of employees) {
        await this.payslipModel()
          .query(trx)
          .insert({
            payrollRunId: run.id,
            employeeId: employee.id,
            employee: pick(employee, SNAPSHOT_FIELDS) as EmployeeSnapshot,
            basicSalary: Number(employee.basicSalary),
            allowances: employee.allowances,
            deductions: employee.deductions,
          });
      }
      await this.recalculate(run, trx);
      return this.getRun(run.id, trx);
    });
  }

  public setSdlMode(id: number, sdlMode: SdlMode) {
    return this.changeDraft(id, async (run, trx) => {
      await run.$query(trx).patch({ sdlMode });
    });
  }

  /** Changes the pay of one employee in this month only. */
  public async editPayslip(
    id: number,
    payslipId: number,
    { basicSalary, allowances, deductions }: PayAmountsDto,
  ) {
    await this.accounts.validateDeductionAccounts(deductions);

    return this.changeDraft(id, async (_run, trx) => {
      await this.payslipModel()
        .query(trx)
        .findOne({ id: payslipId, payrollRunId: id })
        .patch({ basicSalary, allowances, deductions })
        .throwIfNotFound();
    });
  }

  public deletePayslip(id: number, payslipId: number) {
    return this.changeDraft(id, async (_run, trx) => {
      await this.payslipModel()
        .query(trx)
        .findOne({ id: payslipId, payrollRunId: id })
        .delete()
        .throwIfNotFound();
    });
  }

  public deleteRun(id: number) {
    return this.uow.withTransaction(async (trx: Knex.Transaction) => {
      const run = await this.lockRun(id, 'draft', trx);
      await this.payslipModel().query(trx).where({ payrollRunId: id }).delete();
      await run.$query(trx).delete();
    });
  }

  /** Writes the payroll in the books, on the last day of its month. */
  public approveRun(id: number) {
    return this.uow.withTransaction(async (trx: Knex.Transaction) => {
      const run = await this.lockRun(id, 'draft', trx);
      const payslips = await this.getPayslips(id, trx);

      if (payslips.length === 0) throw new ServiceError('PAYROLL_NO_EMPLOYEES');
      if (payslips.some(({ net }) => Number(net) < 0)) {
        throw new ServiceError('PAYROLL_NET_BELOW_ZERO');
      }
      const date = this.getLastDay(run);
      await this.locking.transactionLockingGuard(new Date(date));
      await this.ledger.writeRun(run, payslips, date, trx);
      await run.$query(trx).patch({
        status: 'approved',
        approvedAt: moment().toMySqlDateTime() as unknown as Date,
      });
      return this.getRun(id, trx);
    });
  }

  /** Takes the payroll out of the books again, to correct it. */
  public reopenRun(id: number) {
    return this.uow.withTransaction(async (trx: Knex.Transaction) => {
      const run = await this.lockRun(id, 'approved', trx);
      const payment = await this.paymentModel()
        .query(trx)
        .findOne({ payrollRunId: id });
      if (payment) throw new ServiceError('PAYROLL_HAS_PAYMENTS');

      await this.locking.transactionLockingGuard(
        new Date(this.getLastDay(run)),
      );
      await this.ledger.remove(RUN_REFERENCE, id, trx);
      await run.$query(trx).patch({ status: 'draft', approvedAt: null });
      return this.getRun(id, trx);
    });
  }

  /** Marks one of the amounts as paid. It is always paid as a whole. */
  public async addPayment(id: number, { kind, ...dto }: PayrollPaymentDto) {
    await this.accounts.validatePaymentAccount(dto.paymentAccountId);
    await this.locking.transactionLockingGuard(new Date(dto.paymentDate));
    const user = await this.tenancyContext.getSystemUser();

    return this.uow.withTransaction(async (trx: Knex.Transaction) => {
      await this.lockRun(id, 'approved', trx);
      const amount = getAmountsDue(await this.getPayslips(id, trx))[kind];
      const paid = await this.paymentModel()
        .query(trx)
        .findOne({ payrollRunId: id, kind });

      if (paid || amount <= 0) throw new ServiceError('PAYROLL_NOTHING_TO_PAY');

      const payment = await this.paymentModel()
        .query(trx)
        .insertAndFetch({
          ...dto,
          paymentDate: toDay(dto.paymentDate),
          kind,
          amount,
          payrollRunId: id,
          userId: user.id,
        });
      await this.ledger.writePayment(payment, trx);
      return this.getRun(id, trx);
    });
  }

  public deletePayment(id: number, paymentId: number) {
    return this.uow.withTransaction(async (trx: Knex.Transaction) => {
      await this.lockRun(id, 'approved', trx);
      const payment = await this.paymentModel()
        .query(trx)
        .findOne({ id: paymentId, payrollRunId: id })
        .throwIfNotFound();

      await this.locking.transactionLockingGuard(new Date(payment.paymentDate));
      await this.ledger.remove(PAYMENT_REFERENCE, paymentId, trx);
      await payment.$query(trx).delete();
      return this.getRun(id, trx);
    });
  }

  /** The built-in rates and the ones that the office added, newest first. */
  public async getAllRates() {
    const added = await this.rateModel().query();

    // The added ones go last, so they win from built-in ones of the same month.
    return [
      ...BUILT_IN_RATES,
      ...added.map(({ id, effectiveFrom, rates }) => ({
        id,
        effectiveFrom: toDay(effectiveFrom),
        rates,
      })),
    ].sort((a, b) => b.effectiveFrom.localeCompare(a.effectiveFrom));
  }

  /** Adds the rates from a month on, or corrects the ones of that month. */
  public async saveRates({ effectiveFrom, rates }: PayrollRatesDto) {
    const firstDay = `${effectiveFrom}-01`;
    const existing = await this.rateModel()
      .query()
      .findOne({ effectiveFrom: firstDay });

    if (existing) await existing.$query().patch({ rates });
    else {
      await this.rateModel().query().insert({ effectiveFrom: firstDay, rates });
    }
    return this.getAllRates();
  }

  public async deleteRates(id: number) {
    await this.rateModel().query().deleteById(id).throwIfNotFound();
  }

  public getPayslips(id: number, trx?: Knex.Transaction) {
    return this.payslipModel()
      .query(trx)
      .where({ payrollRunId: id })
      .orderBy('id');
  }

  private getLastDay = ({ month }: PayrollRun) =>
    toDay(moment(month).endOf('month').toDate());

  private async lockRun(
    id: number,
    status: PayrollRun['status'],
    trx: Knex.Transaction,
  ) {
    const run = await this.runModel()
      .query(trx)
      .findById(id)
      .forUpdate()
      .throwIfNotFound();
    if (run.status !== status) {
      throw new ServiceError(
        status === 'draft' ? 'PAYROLL_IS_APPROVED' : 'PAYROLL_IS_DRAFT',
      );
    }
    return run;
  }

  private changeDraft(
    id: number,
    work: (run: PayrollRun, trx: Knex.Transaction) => Promise<void>,
  ) {
    return this.uow.withTransaction(async (trx: Knex.Transaction) => {
      await work(await this.lockRun(id, 'draft', trx), trx);
      const run = await this.runModel().query(trx).findById(id);
      await this.recalculate(run, trx);
      return this.getRun(id, trx);
    });
  }

  private paysSdl = (run: PayrollRun, employees: number) =>
    run.sdlMode === 'auto'
      ? employees >= run.rates.sdlMinimumEmployees
      : run.sdlMode === 'yes';

  private async recalculate(run: PayrollRun, trx: Knex.Transaction) {
    const payslips = await this.getPayslips(run.id, trx);
    const paysSdl = this.paysSdl(run, payslips.length);

    for (const payslip of payslips) {
      const amounts = calculatePayslip(
        {
          basicSalary: Number(payslip.basicSalary),
          allowances: payslip.allowances,
          deductions: payslip.deductions,
          taxType: payslip.employee.taxType,
          paysNssf: !!payslip.employee.paysNssf,
          hasStudentLoan: !!payslip.employee.hasStudentLoan,
          paysSdl,
        },
        run.rates,
      );
      await payslip.$query(trx).patch(amounts);
    }
  }

  private summarize(
    run: PayrollRun,
    payslips: Payslip[],
    payments: PayrollPayment[],
  ) {
    const month = toDay(run.month);
    const due = getAmountsDue(payslips);

    return {
      id: run.id,
      month: month.slice(0, 7),
      status: run.status,
      sdlMode: run.sdlMode,
      paysSdl: this.paysSdl(run, payslips.length),
      employees: payslips.length,
      totals: Object.fromEntries(
        AMOUNT_FIELDS.map((field) => [
          field,
          round(sumBy(payslips, (payslip) => Number(payslip[field]))),
        ]),
      ),
      payments: PAYMENT_KINDS.filter((kind) => due[kind] > 0).map((kind) => {
        const payment = payments.find((item) => item.kind === kind);

        return {
          kind,
          amount: due[kind],
          dueDate: getDueDate(month, kind),
          paid: payment
            ? {
                id: payment.id,
                date: toDay(payment.paymentDate),
                method: payment.paymentMethod,
                referenceNo: payment.referenceNo,
              }
            : null,
        };
      }),
    };
  }
}
