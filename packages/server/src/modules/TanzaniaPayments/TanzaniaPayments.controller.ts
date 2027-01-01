import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  ParseEnumPipe,
  ParseIntPipe,
  Post,
  Put,
  UseGuards,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ApiOperation, ApiParam, ApiResponse, ApiTags } from '@nestjs/swagger';
import { ApiCommonHeaders } from '@/common/decorators/ApiCommonHeaders';
import { PaymentReceiveAction } from '@/modules/PaymentReceived/types/PaymentReceived.types';
import { AuthorizationGuard } from '@/modules/Roles/Authorization.guard';
import { PermissionGuard } from '@/modules/Roles/Permission.guard';
import { RequirePermission } from '@/modules/Roles/RequirePermission.decorator';
import { AbilitySubject } from '@/modules/Roles/Roles.types';
import { PreferencesAction } from '@/modules/Settings/Settings.types';
import {
  GatewayPaymentResponseDto,
  PaymentGatewayResponseDto,
  PaymentOptionResponseDto,
  SavePaymentGatewayDto,
  StartGatewayPaymentDto,
} from './dtos/TanzaniaPayments.dto';
import { TanzaniaPaymentsService } from './TanzaniaPayments.service';
import { PaymentGatewayName } from './TanzaniaPayments.types';

@ApiTags('Tanzania Payments')
@ApiCommonHeaders()
@Controller('tanzania-payments')
@UseGuards(AuthorizationGuard, PermissionGuard)
export class TanzaniaPaymentsController {
  constructor(
    private readonly paymentsService: TanzaniaPaymentsService,
    private readonly configService: ConfigService,
  ) {}

  /** Lists the gateways and their settings. */
  @Get('gateways')
  @RequirePermission(PreferencesAction.Mutate, AbilitySubject.Preferences)
  @ApiOperation({ summary: 'Retrieves the payment gateways settings.' })
  @ApiResponse({ status: 200, type: [PaymentGatewayResponseDto] })
  getGateways() {
    return this.paymentsService.getGateways();
  }

  /** Saves the settings of a gateway. */
  @Put('gateways/:gateway')
  @RequirePermission(PreferencesAction.Mutate, AbilitySubject.Preferences)
  @ApiOperation({ summary: 'Saves the settings of a payment gateway.' })
  @ApiParam({ name: 'gateway', enum: PaymentGatewayName })
  @ApiResponse({ status: 200 })
  saveGateway(
    @Param('gateway', new ParseEnumPipe(PaymentGatewayName))
    gateway: PaymentGatewayName,
    @Body() dto: SavePaymentGatewayDto,
  ) {
    return this.paymentsService.saveGateway(gateway, dto);
  }

  /** Lists the enabled ways to pay. */
  @Get('options')
  @RequirePermission(PaymentReceiveAction.View, AbilitySubject.PaymentReceive)
  @ApiOperation({ summary: 'Retrieves the enabled ways to pay.' })
  @ApiResponse({ status: 200, type: [PaymentOptionResponseDto] })
  getPaymentOptions() {
    return this.paymentsService.getPaymentOptions();
  }

  /** Lists the gateway payments of an invoice. */
  @Get('invoices/:invoiceId/payments')
  @RequirePermission(PaymentReceiveAction.View, AbilitySubject.PaymentReceive)
  @ApiOperation({ summary: 'Retrieves the gateway payments of an invoice.' })
  @ApiResponse({ status: 200, type: [GatewayPaymentResponseDto] })
  getInvoicePayments(@Param('invoiceId', ParseIntPipe) invoiceId: number) {
    return this.paymentsService.getInvoicePayments(invoiceId);
  }

  /** Asks a customer to pay an invoice. */
  @Post('invoices/:invoiceId/payments')
  @RequirePermission(PaymentReceiveAction.Create, AbilitySubject.PaymentReceive)
  @ApiOperation({ summary: 'Starts a gateway payment of an invoice.' })
  @ApiResponse({ status: 201, type: GatewayPaymentResponseDto })
  startInvoicePayment(
    @Param('invoiceId', ParseIntPipe) invoiceId: number,
    @Body() dto: StartGatewayPaymentDto,
  ) {
    return this.paymentsService.startInvoicePayment(
      invoiceId,
      dto,
      this.configService.get<string>('app.baseUrl'),
    );
  }

  /** Asks the gateway about a payment. */
  @Post('payments/:reference/check')
  @HttpCode(200)
  @RequirePermission(PaymentReceiveAction.View, AbilitySubject.PaymentReceive)
  @ApiOperation({ summary: 'Checks the status of a gateway payment.' })
  @ApiResponse({ status: 200, type: GatewayPaymentResponseDto })
  checkPayment(@Param('reference') reference: string) {
    return this.paymentsService.checkPayment(reference);
  }
}
