import { Module } from '@nestjs/common';
import { AccountsModule } from '@/modules/Accounts/Accounts.module';
import { PaymentLinksModule } from '@/modules/PaymentLinks/PaymentLinks.module';
import { PaymentsReceivedModule } from '@/modules/PaymentReceived/PaymentsReceived.module';
import { RegisterTenancyModel } from '@/modules/Tenancy/TenancyModels/Tenancy.module';
import { TenancyModule } from '@/modules/Tenancy/Tenancy.module';
import { GatewayCredentialsCryptoService } from './GatewayCredentialsCrypto.service';
import { AzamPayGateway } from './gateways/AzamPayGateway';
import { ClickPesaGateway } from './gateways/ClickPesaGateway';
import { PesapalGateway } from './gateways/PesapalGateway';
import { SelcomGateway } from './gateways/SelcomGateway';
import { GatewayPayment } from './models/GatewayPayment.model';
import { PaymentGatewayAccount } from './models/PaymentGatewayAccount.model';
import { TanzaniaPaymentsController } from './TanzaniaPayments.controller';
import { TanzaniaPaymentsService } from './TanzaniaPayments.service';
import { TanzaniaPaymentsContextService } from './TanzaniaPaymentsContext.service';
import {
  TanzaniaPaymentLinksController,
  TanzaniaPaymentsWebhooksController,
} from './TanzaniaPaymentsPublic.controller';

const models = [
  RegisterTenancyModel(PaymentGatewayAccount),
  RegisterTenancyModel(GatewayPayment),
];

@Module({
  imports: [
    TenancyModule,
    AccountsModule,
    PaymentsReceivedModule,
    PaymentLinksModule,
    ...models,
  ],
  providers: [
    AzamPayGateway,
    ClickPesaGateway,
    SelcomGateway,
    PesapalGateway,
    GatewayCredentialsCryptoService,
    TanzaniaPaymentsContextService,
    TanzaniaPaymentsService,
  ],
  controllers: [
    TanzaniaPaymentsController,
    TanzaniaPaymentLinksController,
    TanzaniaPaymentsWebhooksController,
  ],
  exports: [TanzaniaPaymentsService],
})
export class TanzaniaPaymentsModule {}
