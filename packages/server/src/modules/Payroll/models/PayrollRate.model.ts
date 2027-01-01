import { BaseModel } from '@/models/Model';
import type { PayrollRates } from '../Payroll.types';

/** Rates that the office added itself. */
export class PayrollRate extends BaseModel {
  readonly id!: number;
  readonly effectiveFrom!: string;
  readonly rates!: PayrollRates;

  static get tableName() {
    return 'payroll_rates';
  }

  static get jsonAttributes() {
    return ['rates'];
  }

  get timestamps() {
    return ['createdAt', 'updatedAt'];
  }
}
