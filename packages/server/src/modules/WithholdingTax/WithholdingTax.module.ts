import { Module } from '@nestjs/common';
import { BillPaymentsModule } from '@/modules/BillPayments/BillPayments.module';
import { PaymentsReceivedModule } from '@/modules/PaymentReceived/PaymentsReceived.module';
import { RegisterTenancyModel } from '@/modules/Tenancy/TenancyModels/Tenancy.module';
import { TenancyModule } from '@/modules/Tenancy/Tenancy.module';
import { BillPayment } from '@/modules/BillPayments/models/BillPayment';
import { Expense } from '@/modules/Expenses/models/Expense.model';
import { PaymentReceived } from '@/modules/PaymentReceived/models/PaymentReceived';
import { WithholdingTaxController } from './WithholdingTax.controller';
import { WithholdingTaxReportService } from './WithholdingTaxReport.service';

@Module({
  imports: [
    TenancyModule,
    BillPaymentsModule,
    PaymentsReceivedModule,
    RegisterTenancyModel(BillPayment),
    RegisterTenancyModel(PaymentReceived),
    RegisterTenancyModel(Expense),
  ],
  controllers: [WithholdingTaxController],
  providers: [WithholdingTaxReportService],
})
export class WithholdingTaxModule {}
