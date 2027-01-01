import { Inject, Injectable } from '@nestjs/common';
import { Knex } from 'knex';
import { groupBy, sumBy } from 'lodash';
import { Account } from '@/modules/Accounts/models/Account.model';
import { Ledger } from '@/modules/Ledger/Ledger';
import { LedgerStorageService } from '@/modules/Ledger/LedgerStorage.service';
import { ILedgerEntry } from '@/modules/Ledger/types/Ledger.types';
import { TenantModelProxy } from '@/modules/System/models/TenantBaseModel';
import { TenancyContext } from '@/modules/Tenancy/TenancyContext.service';
import { round } from './calculatePayslip';
import { PayrollPayment } from './models/PayrollPayment.model';
import { PayrollRun } from './models/PayrollRun.model';
import { Payslip } from './models/Payslip.model';
import type { PaymentKind } from './Payroll.types';
import { PayrollAccounts } from './PayrollAccounts.service';

export const RUN_REFERENCE = 'PayrollRun';
export const PAYMENT_REFERENCE = 'PayrollPayment';

interface Leg {
  accountId: number;
  debit?: number;
  credit?: number;
}

const total = (payslips: Payslip[], field: keyof Payslip) =>
  round(sumBy(payslips, (payslip) => Number(payslip[field])));

/**
 * What each one is owed. The deductions that pay back an account, such as a
 * salary advance, are settled when the payroll is approved.
 */
export const getAmountsDue = (
  payslips: Payslip[],
): Record<PaymentKind, number> => ({
  salaries: total(payslips, 'net'),
  paye: total(payslips, 'paye'),
  sdl: total(payslips, 'sdl'),
  nssf: round(
    total(payslips, 'nssfEmployee') + total(payslips, 'nssfEmployer'),
  ),
  wcf: total(payslips, 'wcf'),
  student_loan: total(payslips, 'studentLoan'),
  other: round(
    sumBy(
      payslips.flatMap(({ deductions }) => deductions),
      ({ amount, accountId }) => (accountId ? 0 : amount),
    ),
  ),
});

/** Writes the payrolls and their payments in the books. */
@Injectable()
export class PayrollLedger {
  constructor(
    private readonly ledgerStorage: LedgerStorageService,
    private readonly accounts: PayrollAccounts,
    private readonly tenancyContext: TenancyContext,
    @Inject(Account.name)
    private readonly accountModel: TenantModelProxy<typeof Account>,
  ) {}

  public async writeRun(
    run: PayrollRun,
    payslips: Payslip[],
    date: string,
    trx: Knex.Transaction,
  ) {
    const expenses = await this.accounts.getExpenseAccounts(trx);
    const payable = await this.accounts.getPayableAccounts(trx);
    const due = getAmountsDue(payslips);

    const contributions = round(
      total(payslips, 'nssfEmployer') +
        total(payslips, 'sdl') +
        total(payslips, 'wcf'),
    );
    const paidBack = groupBy(
      payslips
        .flatMap(({ deductions }) => deductions)
        .filter(({ accountId }) => accountId),
      'accountId',
    );
    await this.write(
      RUN_REFERENCE,
      run.id,
      date,
      [
        { accountId: expenses.salaries, debit: total(payslips, 'gross') },
        { accountId: expenses.contributions, debit: contributions },
        ...Object.entries(due).map(([kind, credit]) => ({
          accountId: payable[kind as PaymentKind],
          credit,
        })),
        ...Object.entries(paidBack).map(([accountId, deductions]) => ({
          accountId: Number(accountId),
          credit: round(sumBy(deductions, 'amount')),
        })),
      ],
      trx,
    );
  }

  public async writePayment(payment: PayrollPayment, trx: Knex.Transaction) {
    const payable = await this.accounts.getPayableAccounts(trx);
    const amount = Number(payment.amount);

    await this.write(
      PAYMENT_REFERENCE,
      payment.id,
      payment.paymentDate,
      [
        { accountId: payable[payment.kind], debit: amount },
        { accountId: payment.paymentAccountId, credit: amount },
      ],
      trx,
      payment.referenceNo,
    );
  }

  public async remove(
    reference: typeof RUN_REFERENCE | typeof PAYMENT_REFERENCE,
    id: number,
    trx: Knex.Transaction,
  ) {
    await this.ledgerStorage.deleteByReference(id, reference, trx);
  }

  private async write(
    transactionType: string,
    transactionId: number,
    date: string,
    legs: Leg[],
    trx: Knex.Transaction,
    referenceNumber?: string | null,
  ) {
    const { baseCurrency } = await this.tenancyContext.getTenantMetadata();
    const user = await this.tenancyContext.getSystemUser();

    const used = legs.filter(
      ({ debit, credit }) => (debit ?? 0) + (credit ?? 0) > 0,
    );
    // The side that raises the balance belongs to the account, not to the leg.
    const accounts = await this.accountModel()
      .query(trx)
      .findByIds(used.map(({ accountId }) => accountId));
    const normals = new Map(
      accounts.map((account) => [account.id, account.accountNormal]),
    );
    const entries = used.map(
      ({ accountId, debit = 0, credit = 0 }, index) =>
        ({
          accountId,
          debit,
          credit,
          accountNormal: normals.get(accountId),
          currencyCode: baseCurrency,
          exchangeRate: 1,
          transactionType,
          transactionId,
          referenceNumber,
          date,
          userId: user.id,
          index: index + 1,
        }) as unknown as ILedgerEntry,
    );
    await this.ledgerStorage.commit(new Ledger(entries), trx);
  }
}
