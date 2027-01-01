import { Inject, Injectable } from '@nestjs/common';
import { sortBy, sumBy } from 'lodash';
import * as moment from 'moment';
import { BillPayment } from '@/modules/BillPayments/models/BillPayment';
import { Expense } from '@/modules/Expenses/models/Expense.model';
import { PaymentReceived } from '@/modules/PaymentReceived/models/PaymentReceived';
import { TenantModelProxy } from '@/modules/System/models/TenantBaseModel';
import { TenancyContext } from '@/modules/Tenancy/TenancyContext.service';
import {
  WithholdingTaxReportDto,
  WithholdingTaxReportGroupDto,
  WithholdingTaxReportQueryDto,
  WithholdingTaxReportRowDto,
} from './dtos/WithholdingTaxReport.dto';

interface ReportPayment {
  id: number;
  paymentDate: string | Date;
  amount: number;
  exchangeRate: number;
  withholdingTaxAmount: number;
  withholdingVatAmount: number;
  withholdingCertificateNo?: string;
}

interface ReportContact {
  displayName?: string;
  taxNumber?: string;
}

@Injectable()
export class WithholdingTaxReportService {
  constructor(
    private readonly tenancyContext: TenancyContext,

    @Inject(PaymentReceived.name)
    private readonly paymentReceivedModel: TenantModelProxy<
      typeof PaymentReceived
    >,

    @Inject(BillPayment.name)
    private readonly billPaymentModel: TenantModelProxy<typeof BillPayment>,

    @Inject(Expense.name)
    private readonly expenseModel: TenantModelProxy<typeof Expense>,
  ) {}

  /** Lists the tax withheld in the given dates, in the base currency. */
  public async getReport(
    query: WithholdingTaxReportQueryDto,
  ): Promise<WithholdingTaxReportDto> {
    const { baseCurrency } = await this.tenancyContext.getTenantMetadata();
    const withheld = (builder) =>
      builder
        .whereBetween('paymentDate', [
          moment(query.fromDate).format('YYYY-MM-DD'),
          moment(query.toDate).format('YYYY-MM-DD 23:59:59'),
        ])
        .where((where) =>
          where
            .where('withholdingTaxAmount', '>', 0)
            .orWhere('withholdingVatAmount', '>', 0),
        )
        .orderBy([{ column: 'paymentDate' }, { column: 'id' }]);

    const received = await this.paymentReceivedModel()
      .query()
      .modify(withheld)
      .withGraphFetched('customer');

    const made = await this.billPaymentModel()
      .query()
      .modify(withheld)
      .withGraphFetched('vendor');

    // A draft expense is not in the books yet.
    const expenses = await this.expenseModel()
      .query()
      .modify(withheld)
      .whereNotNull('publishedAt');

    return {
      currencyCode: baseCurrency,
      fromCustomers: this.createGroup(
        received.map((payment) =>
          this.createRow(payment, payment.customer, payment.paymentReceiveNo),
        ),
      ),
      fromSuppliers: this.createGroup(
        sortBy(
          [
            ...made.map((payment) =>
              this.createRow(payment, payment.vendor, payment.paymentNumber),
            ),
            ...expenses.map((expense) => ({
              ...this.createRow(
                { ...expense, amount: expense.totalAmount } as ReportPayment,
                {
                  displayName: expense.withholdingPayeeName,
                  taxNumber: expense.withholdingPayeeTaxNumber,
                },
                expense.referenceNo,
              ),
              type: 'expense' as const,
            })),
          ],
          'date',
        ),
      ),
    };
  }

  private createRow(
    payment: ReportPayment,
    contact: ReportContact | undefined,
    paymentNumber: string | undefined,
  ): WithholdingTaxReportRowDto {
    const rate = payment.exchangeRate || 1;

    return {
      paymentId: payment.id,
      type: 'payment',
      date: moment(payment.paymentDate).format('YYYY-MM-DD'),
      contactName: contact?.displayName ?? '',
      contactTaxNumber: contact?.taxNumber || null,
      paymentNumber: paymentNumber || null,
      certificateNo: payment.withholdingCertificateNo || null,
      paymentAmount: payment.amount * rate,
      taxAmount: payment.withholdingTaxAmount * rate,
      vatAmount: payment.withholdingVatAmount * rate,
    };
  }

  private createGroup(
    rows: WithholdingTaxReportRowDto[],
  ): WithholdingTaxReportGroupDto {
    return {
      rows,
      totalTaxAmount: sumBy(rows, 'taxAmount'),
      totalVatAmount: sumBy(rows, 'vatAmount'),
    };
  }
}
