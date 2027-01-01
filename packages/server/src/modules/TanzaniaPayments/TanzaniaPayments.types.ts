export enum PaymentGatewayName {
  AzamPay = 'AzamPay',
  ClickPesa = 'ClickPesa',
  Selcom = 'Selcom',
  Pesapal = 'Pesapal',
}

export enum MobileNetwork {
  MPesa = 'M-Pesa',
  Mixx = 'Mixx by Yas',
  AirtelMoney = 'Airtel Money',
  HaloPesa = 'HaloPesa',
  AzamPesa = 'AzamPesa',
}

export enum GatewayPaymentStatus {
  Pending = 'pending',
  Succeeded = 'succeeded',
  Failed = 'failed',
  /** The money arrived, but a person has to record it. */
  Review = 'review',
}

export type GatewayCredentials = Record<string, string>;

export interface GatewayContext {
  credentials: GatewayCredentials;
  sandbox: boolean;
}

export interface GatewayPaymentInput {
  reference: string;
  amount: number;
  currency: string;
  /** International format without the plus sign, such as 255712345678. */
  phone: string;
  network: MobileNetwork | null;
  description: string;
  customerName: string;
  customerEmail: string;
  callbackUrl: string;
  returnUrl: string;
}

export interface GatewayInitiateResult {
  transactionId?: string;
  /** Hosted page that the customer has to open to pay. */
  redirectUrl?: string;
}

export interface GatewayStatusResult {
  status:
    | GatewayPaymentStatus.Pending
    | GatewayPaymentStatus.Succeeded
    | GatewayPaymentStatus.Failed;
  amount?: number;
  currency?: string;
  transactionId?: string;
  message?: string;
}

export interface GatewayCallbackInput {
  body: Record<string, any>;
  query: Record<string, any>;
}

export interface GatewayCallbackResult {
  reference: string;
  /** Present only when the callback itself is proven to be genuine. */
  verified?: GatewayStatusResult;
}

export const TZ_PAYMENT_ERRORS = {
  GATEWAY_NOT_CONFIGURED: 'PAYMENT_GATEWAY_NOT_CONFIGURED',
  GATEWAY_CREDENTIALS_MISSING: 'PAYMENT_GATEWAY_CREDENTIALS_MISSING',
  GATEWAY_REJECTED: 'PAYMENT_GATEWAY_REJECTED',
  INVALID_PHONE: 'INVALID_MOBILE_MONEY_PHONE',
  NETWORK_NOT_SUPPORTED: 'MOBILE_NETWORK_NOT_SUPPORTED',
  CURRENCY_NOT_SUPPORTED: 'MOBILE_MONEY_CURRENCY_NOT_SUPPORTED',
  INVOICE_NOT_PAYABLE: 'INVOICE_NOT_PAYABLE',
  AMOUNT_EXCEEDS_DUE: 'PAYMENT_AMOUNT_EXCEEDS_DUE',
  TOO_MANY_REQUESTS: 'TOO_MANY_PAYMENT_REQUESTS',
  INVALID_CALLBACK: 'INVALID_PAYMENT_CALLBACK',
};
