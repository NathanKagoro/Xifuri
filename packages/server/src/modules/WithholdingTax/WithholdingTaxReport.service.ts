import { Inject, Injectable } from '@nestjs/common';
import { sumBy } from 'lodash';
import * as moment from 'moment';
import { BillPayment } from '@/modules/BillPayments/models/BillPayment';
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
          moment(query.toDate).format('YYYY-MM-DD'),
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

    return {
      currencyCode: baseCurrency,
      fromCustomers: this.createGroup(
        received.map((payment) =>
          this.createRow(payment, payment.customer, payment.paymentReceiveNo),
        ),
      ),
      fromSuppliers: this.createGroup(
        made.map((payment) =>
          this.createRow(payment, payment.vendor, payment.paymentNumber),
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
