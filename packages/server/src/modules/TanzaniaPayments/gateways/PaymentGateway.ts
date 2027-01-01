import {
  GatewayCallbackInput,
  GatewayCallbackResult,
  GatewayContext,
  GatewayInitiateResult,
  GatewayPaymentInput,
  GatewayStatusResult,
  MobileNetwork,
  PaymentGatewayName,
} from '../TanzaniaPayments.types';

const REQUEST_TIMEOUT = 30000;

/** The gateway answered and refused the request, so no money can move. */
export class GatewayRejectedError extends Error {}

/** The gateway did not answer clearly, so the payment may still happen. */
export class GatewayUnreachableError extends Error {}

export abstract class PaymentGateway {
  abstract readonly name: PaymentGatewayName;

  /** Credentials that the business copies from its gateway account. */
  abstract readonly credentialFields: string[];

  /** Networks that get a payment prompt on the phone. */
  abstract readonly networks: MobileNetwork[];

  /** Whether the customer pays on a page hosted by the gateway. */
  readonly hostedPage: boolean = false;

  /** Starts the payment. */
  abstract initiate(
    context: GatewayContext,
    input: GatewayPaymentInput,
  ): Promise<GatewayInitiateResult>;

  /** Reads the payment reference of a callback. */
  abstract readCallback(
    context: GatewayContext,
    input: GatewayCallbackInput,
  ): Promise<GatewayCallbackResult>;

  /** Asks the gateway for the status, null when it offers no such request. */
  abstract fetchStatus(
    context: GatewayContext,
    reference: string,
    transactionId: string | null,
  ): Promise<GatewayStatusResult | null>;

  /** Sends a JSON request and returns the parsed response. */
  protected async request<T = any>(
    url: string,
    options: {
      method?: string;
      headers?: Record<string, string>;
      body?: unknown;
      allowNotFound?: boolean;
    } = {},
  ): Promise<T | null> {
    let response: Response;

    try {
      response = await fetch(url, {
        method: options.method ?? 'POST',
        headers: {
          Accept: 'application/json',
          ...(options.body ? { 'Content-Type': 'application/json' } : {}),
          ...options.headers,
        },
        body: options.body ? JSON.stringify(options.body) : undefined,
        redirect: 'error',
        signal: AbortSignal.timeout(REQUEST_TIMEOUT),
      });
    } catch {
      throw new GatewayUnreachableError(`${this.name} could not be reached.`);
    }
    const text = await response.text();
    const data = this.parseJson(text);

    if (response.status === 404 && options.allowNotFound) {
      return null;
    }
    if (response.status >= 500) {
      throw new GatewayUnreachableError(`${this.name} is not available.`);
    }
    if (!response.ok) {
      throw new GatewayRejectedError(
        this.readMessage(data) ?? `${this.name} refused the request.`,
      );
    }
    if (data === null) {
      throw new GatewayUnreachableError(
        `${this.name} sent an unreadable answer.`,
      );
    }
    return data as T;
  }

  /** Parses JSON, null when it is not valid. */
  private parseJson(text: string): any {
    try {
      return JSON.parse(text);
    } catch {
      return null;
    }
  }

  /** Reads the error message of a gateway response. */
  private readMessage(data: any): string | null {
    const message = data?.message ?? data?.error?.message;

    return typeof message === 'string' && message
      ? message.slice(0, 200)
      : null;
  }
}
