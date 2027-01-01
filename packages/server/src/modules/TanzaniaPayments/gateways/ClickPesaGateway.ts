import { createHmac } from 'crypto';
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

const BASE_URL = 'https://api.clickpesa.com/third-parties';

/** Sorts the object keys so that the checksum does not depend on the order. */
const canonicalize = (value: any): any => {
  if (Array.isArray(value)) return value.map(canonicalize);
  if (value === null || typeof value !== 'object') return value;

  return Object.fromEntries(
    Object.keys(value)
      .sort()
      .map((key) => [key, canonicalize(value[key])]),
  );
};

/** Computes the ClickPesa request checksum. */
export const clickPesaChecksum = (key: string, payload: object): string =>
  createHmac('sha256', key)
    .update(JSON.stringify(canonicalize(payload)))
    .digest('hex');

@Injectable()
export class ClickPesaGateway extends PaymentGateway {
  readonly name = PaymentGatewayName.ClickPesa;
  readonly credentialFields = ['clientId', 'apiKey', 'checksumKey'];
  readonly networks = [
    MobileNetwork.MPesa,
    MobileNetwork.Mixx,
    MobileNetwork.AirtelMoney,
    MobileNetwork.HaloPesa,
  ];

  /** Sends the payment prompt. ClickPesa finds the network by itself. */
  async initiate(
    context: GatewayContext,
    input: GatewayPaymentInput,
  ): Promise<GatewayInitiateResult> {
    const payload = {
      amount: String(input.amount),
      currency: input.currency,
      orderReference: input.reference,
      phoneNumber: input.phone,
    };
    const { checksumKey } = context.credentials;
    const response = await this.request(
      `${BASE_URL}/payments/initiate-ussd-push-request`,
      {
        headers: await this.authHeaders(context),
        body: {
          ...payload,
          ...(checksumKey && {
            checksum: clickPesaChecksum(checksumKey, payload),
          }),
        },
      },
    );
    if (response.status === 'FAILED') {
      throw new GatewayRejectedError(response.message || 'ClickPesa refused.');
    }
    return { transactionId: response.id };
  }

  /** Reads the reference only, the status request confirms the payment. */
  async readCallback(
    _context: GatewayContext,
    { body }: GatewayCallbackInput,
  ): Promise<GatewayCallbackResult> {
    return { reference: String(body.data?.orderReference ?? '') };
  }

  /** Asks ClickPesa for the payments of the reference. */
  async fetchStatus(
    context: GatewayContext,
    reference: string,
  ): Promise<GatewayStatusResult> {
    const response = await this.request(
      `${BASE_URL}/payments/${encodeURIComponent(reference)}`,
      {
        method: 'GET',
        headers: await this.authHeaders(context),
        allowNotFound: true,
      },
    );
    const payments = ([] as any[])
      .concat(response ?? [])
      .filter((payment) => payment.orderReference === reference);
    const paid = payments.find((payment) =>
      ['SUCCESS', 'SETTLED'].includes(payment.status),
    );
    if (paid) {
      return {
        status: GatewayPaymentStatus.Succeeded,
        amount: Number(paid.collectedAmount),
        currency: paid.collectedCurrency,
        transactionId: paid.paymentReference || paid.id,
      };
    }
    const failed =
      payments.length > 0 &&
      payments.every((payment) => payment.status === 'FAILED');

    return failed
      ? {
          status: GatewayPaymentStatus.Failed,
          message: payments[0].message,
        }
      : { status: GatewayPaymentStatus.Pending };
  }

  /** Signs in and returns the request headers. */
  private async authHeaders(
    context: GatewayContext,
  ): Promise<Record<string, string>> {
    const { clientId, apiKey } = context.credentials;
    const response = await this.request(`${BASE_URL}/generate-token`, {
      headers: { 'client-id': clientId, 'api-key': apiKey },
    });
    if (!response.token) {
      throw new GatewayRejectedError('ClickPesa did not accept the keys.');
    }
    const token = String(response.token);

    // The token already starts with "Bearer".
    return {
      Authorization: token.startsWith('Bearer') ? token : `Bearer ${token}`,
    };
  }
}
