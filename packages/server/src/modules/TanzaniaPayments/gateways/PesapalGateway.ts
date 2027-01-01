import { Injectable } from '@nestjs/common';
import {
  GatewayCallbackInput,
  GatewayCallbackResult,
  GatewayContext,
  GatewayInitiateResult,
  GatewayPaymentInput,
  GatewayPaymentStatus,
  GatewayStatusResult,
  MobileNetwork,
  PaymentGatewayName,
} from '../TanzaniaPayments.types';
import { GatewayRejectedError, PaymentGateway } from './PaymentGateway';

/** Cards, and mobile money on the Pesapal payment page. */
@Injectable()
export class PesapalGateway extends PaymentGateway {
  readonly name = PaymentGatewayName.Pesapal;
  readonly credentialFields = ['consumerKey', 'consumerSecret'];
  readonly networks: MobileNetwork[] = [];
  readonly hostedPage = true;

  /** Creates the order and returns the payment page. */
  async initiate(
    context: GatewayContext,
    input: GatewayPaymentInput,
  ): Promise<GatewayInitiateResult> {
    const headers = await this.authHeaders(context);
    const ipn = await this.request(
      `${this.baseUrl(context)}/api/URLSetup/RegisterIPN`,
      {
        headers,
        body: { url: input.callbackUrl, ipn_notification_type: 'POST' },
      },
    );
    if (!ipn.ipn_id) {
      throw new GatewayRejectedError('Pesapal refused the callback address.');
    }
    const [firstName, ...lastNames] = input.customerName.split(' ');
    const order = await this.request(
      `${this.baseUrl(context)}/api/Transactions/SubmitOrderRequest`,
      {
        headers,
        body: {
          id: input.reference,
          currency: input.currency,
          amount: input.amount,
          description: input.description.slice(0, 100),
          callback_url: input.returnUrl,
          notification_id: ipn.ipn_id,
          billing_address: {
            email_address: input.customerEmail,
            phone_number: input.phone,
            first_name: firstName,
            last_name: lastNames.join(' '),
          },
        },
      },
    );
    if (!order.redirect_url || !order.order_tracking_id) {
      throw new GatewayRejectedError(
        order.error?.message || 'Pesapal refused the payment.',
      );
    }
    return {
      transactionId: order.order_tracking_id,
      redirectUrl: order.redirect_url,
    };
  }

  /** Reads the reference only, the status request confirms the payment. */
  async readCallback(
    _context: GatewayContext,
    { body, query }: GatewayCallbackInput,
  ): Promise<GatewayCallbackResult> {
    return {
      reference: String(
        body.OrderMerchantReference ??
          body.orderMerchantReference ??
          query.OrderMerchantReference ??
          '',
      ),
    };
  }

  /** Asks Pesapal for the payment status. */
  async fetchStatus(
    context: GatewayContext,
    reference: string,
    transactionId: string | null,
  ): Promise<GatewayStatusResult> {
    if (!transactionId) {
      return { status: GatewayPaymentStatus.Pending };
    }
    const response = await this.request(
      `${this.baseUrl(context)}/api/Transactions/GetTransactionStatus?orderTrackingId=${encodeURIComponent(transactionId)}`,
      { method: 'GET', headers: await this.authHeaders(context) },
    );
    if (response.merchant_reference !== reference) {
      return { status: GatewayPaymentStatus.Pending };
    }
    if (response.status_code === 1) {
      return {
        status: GatewayPaymentStatus.Succeeded,
        amount: Number(response.amount),
        currency: response.currency,
        transactionId: response.confirmation_code,
      };
    }
    return response.status_code === 2
      ? {
          status: GatewayPaymentStatus.Failed,
          message: response.description,
        }
      : { status: GatewayPaymentStatus.Pending };
  }

  /** Signs in and returns the request headers. */
  private async authHeaders(
    context: GatewayContext,
  ): Promise<Record<string, string>> {
    const { consumerKey, consumerSecret } = context.credentials;
    const response = await this.request(
      `${this.baseUrl(context)}/api/Auth/RequestToken`,
      {
        body: { consumer_key: consumerKey, consumer_secret: consumerSecret },
      },
    );
    if (!response.token) {
      throw new GatewayRejectedError('Pesapal did not accept the keys.');
    }
    return { Authorization: `Bearer ${response.token}` };
  }

  /** Retrieves the API host. */
  private baseUrl(context: GatewayContext): string {
    return context.sandbox
      ? 'https://cybqa.pesapal.com/pesapalv3'
      : 'https://pay.pesapal.com/v3';
  }
}
