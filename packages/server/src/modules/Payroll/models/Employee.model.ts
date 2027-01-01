import { BaseModel } from '@/models/Model';
import type { Allowance, Deduction, TaxType } from '../Payroll.types';

export class Employee extends BaseModel {
  readonly id!: number;
  readonly fullName!: string;
  readonly employeeNo!: string | null;
  readonly jobTitle!: string | null;
  readonly taxNumber!: string | null;
  readonly nssfNumber!: string | null;
  readonly email!: string | null;
  readonly phone!: string | null;
  readonly bankName!: string | null;
  readonly bankAccount!: string | null;
  readonly startDate!: string;
  readonly endDate!: string | null;
  readonly basicSalary!: number;
  readonly allowances!: Allowance[];
  readonly deductions!: Deduction[];
  readonly taxType!: TaxType;
  readonly paysNssf!: boolean;
  readonly hasStudentLoan!: boolean;

  static get tableName() {
    return 'employees';
  }

  static get jsonAttributes() {
    return ['allowances', 'deductions'];
  }

  get timestamps() {
    return ['createdAt', 'updatedAt'];
  }
}
