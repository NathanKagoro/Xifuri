import { BaseModel } from '@/models/Model';
import {
  GatewayPaymentStatus,
  MobileNetwork,
  PaymentGatewayName,
} from '../TanzaniaPayments.types';

export class GatewayPayment extends BaseModel {
  readonly id!: number;
  readonly reference!: string;
  readonly gateway!: PaymentGatewayName;
  readonly network!: MobileNetwork | null;
  readonly phone!: string;
  readonly saleInvoiceId!: number;
  readonly amount!: number;
  readonly currencyCode!: string;
  readonly status!: GatewayPaymentStatus;
  readonly transactionId!: string | null;
  readonly message!: string | null;
  readonly paymentReceiveId!: number | null;
  readonly createdAt!: Date;

  /** Table name. */
  static get tableName() {
    return 'gateway_payments';
  }

  /** Timestamps columns. */
  get timestamps() {
    return ['createdAt', 'updatedAt'];
  }
}
