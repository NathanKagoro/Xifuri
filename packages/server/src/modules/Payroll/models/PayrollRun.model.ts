import { BaseModel } from '@/models/Model';
import type { PayrollRates, PayrollStatus, SdlMode } from '../Payroll.types';

export class PayrollRun extends BaseModel {
  readonly id!: number;
  readonly month!: string;
  readonly status!: PayrollStatus;
  readonly sdlMode!: SdlMode;
  readonly rates!: PayrollRates;
  readonly approvedAt!: Date | null;
  readonly userId!: number;

  static get tableName() {
    return 'payroll_runs';
  }

  static get jsonAttributes() {
    return ['rates'];
  }

  get timestamps() {
    return ['createdAt', 'updatedAt'];
  }
}
