import { BaseModel } from '@/models/Model';
import { PaymentGatewayName } from '../TanzaniaPayments.types';

export class PaymentGatewayAccount extends BaseModel {
  readonly id!: number;
  readonly gateway!: PaymentGatewayName;
  readonly enabled!: boolean;
  readonly sandbox!: boolean;
  /** Encrypted, never sent to the client. */
  readonly credentials!: string;
  readonly callbackToken!: string;
  readonly depositAccountId!: number | null;

  /** Table name. */
  static get tableName() {
    return 'payment_gateway_accounts';
  }

  /** Timestamps columns. */
  get timestamps() {
    return ['createdAt', 'updatedAt'];
  }
}
