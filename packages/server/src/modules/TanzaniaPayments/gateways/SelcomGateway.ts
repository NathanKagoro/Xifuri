import { createHmac } from 'crypto';
import * as moment from 'moment';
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

const FAILED_STATUSES = ['CANCELLED', 'USERCANCELLED', 'REJECTED'];

/** Signs the fields of a Selcom request. */
export const selcomDigest = (
  secret: string,
  timestamp: string,
  fields: Record<string, string | number>,
): string =>
  createHmac('sha256', secret)
    .update(
      [
        `timestamp=${timestamp}`,
        ...Object.entries(fields).map(([key, value]) => `${key}=${value}`),
      ].join('&'),
    )
    .digest('base64');

@Injectable()
export class SelcomGateway extends PaymentGateway {
  readonly name = PaymentGatewayName.Selcom;
  readonly credentialFields = ['vendor', 'apiKey', 'apiSecret'];
  readonly networks = [
    MobileNetwork.MPesa,
    MobileNetwork.Mixx,
    MobileNetwork.AirtelMoney,
    MobileNetwork.HaloPesa,
  ];

  /** Creates the order, then sends the payment prompt. */
  async initiate(
    context: GatewayContext,
    input: GatewayPaymentInput,
  ): Promise<GatewayInitiateResult> {
    const order = await this.signedRequest(
      context,
      'POST',
      '/v1/checkout/create-order-minimal',
      {
        vendor: context.credentials.vendor,
        order_id: input.reference,
        buyer_email: input.customerEmail,
        buyer_name: input.customerName,
        buyer_phone: input.phone,
        amount: input.amount,
        currency: input.currency,
        webhook: Buffer.from(input.callbackUrl).toString('base64'),
        buyer_remarks: 'None',
        merchant_remarks: input.description,
        no_of_items: 1,
      },
    );
    if (order.resultcode !== '000') {
      throw new GatewayRejectedError(order.message || 'Selcom refused.');
    }
    const payment = await this.signedRequest(
      context,
      'POST',
      '/v1/checkout/wallet-payment',
      {
        transid: input.reference,
        order_id: input.reference,
        msisdn: input.phone,
      },
    );
    if (!['000', '111', '927', '999'].includes(payment.resultcode)) {
      throw new GatewayRejectedError(payment.message || 'Selcom refused.');
    }
    return { transactionId: payment.reference || undefined };
  }

  /** Reads the reference only, the status request confirms the payment. */
  async readCallback(
    _context: GatewayContext,
    { body }: GatewayCallbackInput,
  ): Promise<GatewayCallbackResult> {
    return { reference: String(body.order_id ?? '') };
  }

  /** Asks Selcom for the order status. */
  async fetchStatus(
    context: GatewayContext,
    reference: string,
  ): Promise<GatewayStatusResult> {
    const response = await this.signedRequest(
      context,
      'GET',
      '/v1/checkout/order-status',
      { order_id: reference },
    );
    const order = response?.data?.[0];

    if (order?.order_id !== reference) {
      return { status: GatewayPaymentStatus.Pending };
    }
    if (order.payment_status === 'COMPLETED') {
      return {
        status: GatewayPaymentStatus.Succeeded,
        amount: Number(String(order.amount).replace(/,/g, '')),
        transactionId: order.reference || order.transid,
      };
    }
    return FAILED_STATUSES.includes(order.payment_status)
      ? {
          status: GatewayPaymentStatus.Failed,
          message: order.payment_status,
        }
      : { status: GatewayPaymentStatus.Pending };
  }

  /** Sends a signed request. */
  private signedRequest(
    context: GatewayContext,
    method: 'GET' | 'POST',
    path: string,
    fields: Record<string, string | number>,
  ): Promise<any> {
    const { apiKey, apiSecret } = context.credentials;
    const host = context.sandbox
      ? 'https://apigwtest.selcommobile.com'
      : 'https://apigw.selcommobile.com';
    const timestamp = moment().utcOffset(3).format('YYYY-MM-DDTHH:mm:ssZ');
    const query =
      method === 'GET'
        ? `?${new URLSearchParams(fields as Record<string, string>)}`
        : '';

    return this.request(`${host}${path}${query}`, {
      method,
      allowNotFound: method === 'GET',
      headers: {
        Authorization: `SELCOM ${Buffer.from(apiKey).toString('base64')}`,
        'Digest-Method': 'HS256',
        Digest: selcomDigest(apiSecret, timestamp, fields),
        Timestamp: timestamp,
        'Signed-Fields': Object.keys(fields).join(','),
      },
      body: method === 'POST' ? fields : undefined,
    });
  }
}
