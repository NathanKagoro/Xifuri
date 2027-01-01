import { createVerify } from 'crypto';
import { Injectable } from '@nestjs/common';
import {
  GatewayCallbackInput,
  GatewayCallbackResult,
  GatewayContext,
  GatewayInitiateResult,
  GatewayPaymentInput,
  GatewayPaymentStatus,
  MobileNetwork,
  PaymentGatewayName,
} from '../TanzaniaPayments.types';
import { GatewayRejectedError, PaymentGateway } from './PaymentGateway';

const PROVIDERS: Record<MobileNetwork, string> = {
  [MobileNetwork.MPesa]: 'Mpesa',
  [MobileNetwork.Mixx]: 'Tigo',
  [MobileNetwork.AirtelMoney]: 'Airtel',
  [MobileNetwork.HaloPesa]: 'Halopesa',
  [MobileNetwork.AzamPesa]: 'Azampesa',
};

@Injectable()
export class AzamPayGateway extends PaymentGateway {
  readonly name = PaymentGatewayName.AzamPay;
  readonly credentialFields = ['appName', 'clientId', 'clientSecret', 'apiKey'];
  readonly networks = Object.values(MobileNetwork);

  /** Sends the payment prompt to the customer phone. */
  async initiate(
    context: GatewayContext,
    input: GatewayPaymentInput,
  ): Promise<GatewayInitiateResult> {
    const response = await this.request(
      `${this.checkoutUrl(context)}/azampay/mno/checkout`,
      {
        headers: await this.authHeaders(context),
        body: {
          accountNumber: input.phone,
          amount: String(input.amount),
          currency: input.currency,
          externalId: input.reference,
          provider: PROVIDERS[input.network],
        },
      },
    );
    if (!response.success) {
      throw new GatewayRejectedError(response.message || 'AzamPay refused.');
    }
    return { transactionId: response.transactionId };
  }

  /**
   * Verifies the callback signature. Unsigned callbacks are refused, since
   * AzamPay has no request that confirms a collection afterwards.
   */
  async readCallback(
    context: GatewayContext,
    { body }: GatewayCallbackInput,
  ): Promise<GatewayCallbackResult> {
    const { utilityref, externalreference, transactionstatus, operator } = body;

    if (!body.signature || !utilityref) {
      throw new GatewayRejectedError('The AzamPay callback is not signed.');
    }
    const { publicKey } = await this.request(
      `${this.checkoutUrl(context)}/azampay/v1/public-key?format=Pem`,
      { method: 'GET', headers: await this.authHeaders(context) },
    );
    const isValid = createVerify('SHA256')
      .update(
        `${utilityref}${externalreference}${transactionstatus}${operator}`,
      )
      .verify(publicKey, String(body.signature), 'base64');

    if (!isValid) {
      throw new GatewayRejectedError('The AzamPay signature is not valid.');
    }
    const amount = Number(body.amount);

    return {
      reference: String(utilityref),
      verified: {
        status:
          String(transactionstatus).toLowerCase() === 'success'
            ? GatewayPaymentStatus.Succeeded
            : GatewayPaymentStatus.Failed,
        amount: Number.isFinite(amount) ? amount : undefined,
        transactionId: externalreference || body.transid,
        message: body.message,
      },
    };
  }

  /** AzamPay offers no status request for collections. */
  async fetchStatus(): Promise<null> {
    return null;
  }

  /** Signs in and returns the request headers. */
  private async authHeaders(
    context: GatewayContext,
  ): Promise<Record<string, string>> {
    const { appName, clientId, clientSecret, apiKey } = context.credentials;
    const host = context.sandbox
      ? 'https://authenticator-sandbox.azampay.co.tz'
      : 'https://authenticator.azampay.co.tz';

    const response = await this.request(
      `${host}/AppRegistration/GenerateToken`,
      { body: { appName, clientId, clientSecret } },
    );
    if (!response.data?.accessToken) {
      throw new GatewayRejectedError('AzamPay did not accept the keys.');
    }
    return {
      Authorization: `Bearer ${response.data.accessToken}`,
      'X-API-Key': apiKey,
    };
  }

  /** Retrieves the checkout host. */
  private checkoutUrl(context: GatewayContext): string {
    return context.sandbox
      ? 'https://sandbox.azampay.co.tz'
      : 'https://checkout.azampay.co.tz';
  }
}
