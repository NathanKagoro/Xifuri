import {
  All,
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  ParseEnumPipe,
  Post,
  Query,
  Req,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import type { Request } from 'express';
import { PublicRoute } from '@/modules/Auth/guards/jwt.guard';
import {
  GatewayPaymentResponseDto,
  PaymentOptionResponseDto,
  StartGatewayPaymentDto,
} from './dtos/TanzaniaPayments.dto';
import { TanzaniaPaymentsService } from './TanzaniaPayments.service';
import { PaymentGatewayName } from './TanzaniaPayments.types';
import { TanzaniaPaymentsContextService } from './TanzaniaPaymentsContext.service';

/** Payments that a customer makes from a shared invoice link. */
@ApiTags('Tanzania Payments')
@Controller('payment-links/:linkId/mobile-payments')
@PublicRoute()
export class TanzaniaPaymentLinksController {
  constructor(
    private readonly context: TanzaniaPaymentsContextService,
    private readonly paymentsService: TanzaniaPaymentsService,
    private readonly configService: ConfigService,
  ) {}

  /** Lists the ways to pay the shared invoice. */
  @Get('options')
  @ApiOperation({ summary: 'Retrieves the ways to pay a shared invoice.' })
  @ApiResponse({ status: 200, type: [PaymentOptionResponseDto] })
  async getOptions(@Param('linkId') linkId: string) {
    await this.context.openPaymentLink(linkId);

    return this.paymentsService.getPaymentOptions();
  }

  /** Starts a payment of the shared invoice. */
  @Post()
  @Throttle({ default: { limit: 10, ttl: 60000 } })
  @ApiOperation({ summary: 'Starts a payment of a shared invoice.' })
  @ApiResponse({ status: 201, type: GatewayPaymentResponseDto })
  async startPayment(
    @Param('linkId') linkId: string,
    @Body() dto: StartGatewayPaymentDto,
  ) {
    const invoiceId = await this.context.openPaymentLink(linkId);
    const baseUrl = this.configService.get<string>('app.baseUrl');

    return this.paymentsService.startInvoicePayment(
      invoiceId,
      dto,
      `${baseUrl}/payment/${encodeURIComponent(linkId)}`,
    );
  }

  /** Checks a payment of the shared invoice. */
  @Post(':reference/check')
  @HttpCode(200)
  @Throttle({ default: { limit: 60, ttl: 60000 } })
  @ApiOperation({ summary: 'Checks a payment of a shared invoice.' })
  @ApiResponse({ status: 200, type: GatewayPaymentResponseDto })
  async checkPayment(
    @Param('linkId') linkId: string,
    @Param('reference') reference: string,
  ) {
    const invoiceId = await this.context.openPaymentLink(linkId);

    return this.paymentsService.checkPayment(reference, invoiceId);
  }
}

/** Notifications that the gateways send. */
@ApiTags('Tanzania Payments')
@Controller('webhooks/tz-payments')
@PublicRoute()
export class TanzaniaPaymentsWebhooksController {
  constructor(
    private readonly context: TanzaniaPaymentsContextService,
    private readonly paymentsService: TanzaniaPaymentsService,
  ) {}

  /** Handles a gateway notification, which is a POST or a GET request. */
  @All(':organizationId/:gateway/:token')
  @HttpCode(200)
  @ApiOperation({ summary: 'Receives the payment gateways notifications.' })
  async handleCallback(
    @Param('organizationId') organizationId: string,
    @Param('gateway', new ParseEnumPipe(PaymentGatewayName))
    gateway: PaymentGatewayName,
    @Param('token') token: string,
    @Req() request: Request & { rawBody?: Buffer },
    @Body() body: Record<string, any>,
    @Query() query: Record<string, any>,
  ) {
    await this.context.openOrganization(organizationId);
    await this.paymentsService.handleCallback(gateway, token, {
      body: this.readOriginalBody(request, body),
      query,
    });
    return { status: 200, success: true };
  }

  /** Reads the body as sent, since the API renames the keys of requests. */
  private readOriginalBody(
    request: Request & { rawBody?: Buffer },
    body: Record<string, any>,
  ): Record<string, any> {
    if (!request.rawBody?.length) return body ?? {};

    try {
      const parsed = JSON.parse(request.rawBody.toString('utf8'));

      return parsed && typeof parsed === 'object' ? parsed : {};
    } catch {
      return body ?? {};
    }
  }
}
