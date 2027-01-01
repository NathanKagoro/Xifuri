import { BaseModel } from '@/models/Model';
import type { PaymentKind } from '../Payroll.types';

export class PayrollPayment extends BaseModel {
  readonly id!: number;
  readonly payrollRunId!: number;
  readonly kind!: PaymentKind;
  readonly amount!: number;
  readonly paymentDate!: string;
  readonly paymentAccountId!: number;
  readonly paymentMethod!: string | null;
  readonly referenceNo!: string | null;
  readonly userId!: number;

  static get tableName() {
    return 'payroll_payments';
  }

  get timestamps() {
    return ['createdAt', 'updatedAt'];
  }
}
