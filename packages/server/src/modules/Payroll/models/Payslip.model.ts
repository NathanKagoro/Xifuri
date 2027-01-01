import { BaseModel } from '@/models/Model';
import type { Allowance, Deduction } from '../Payroll.types';
import type { Employee } from './Employee.model';

/** What a payslip keeps of the employee, as they were in that month. */
export const SNAPSHOT_FIELDS = [
  'fullName',
  'employeeNo',
  'jobTitle',
  'taxNumber',
  'nssfNumber',
  'bankName',
  'bankAccount',
  'taxType',
  'paysNssf',
  'hasStudentLoan',
] as const;

export type EmployeeSnapshot = Pick<Employee, (typeof SNAPSHOT_FIELDS)[number]>;

export class Payslip extends BaseModel {
  readonly id!: number;
  readonly payrollRunId!: number;
  readonly employeeId!: number;
  readonly employee!: EmployeeSnapshot;
  readonly basicSalary!: number;
  readonly allowances!: Allowance[];
  readonly deductions!: Deduction[];
  readonly gross!: number;
  readonly taxable!: number;
  readonly paye!: number;
  readonly nssfEmployee!: number;
  readonly nssfEmployer!: number;
  readonly studentLoan!: number;
  readonly otherDeductions!: number;
  readonly sdl!: number;
  readonly wcf!: number;
  readonly net!: number;

  static get tableName() {
    return 'payslips';
  }

  static get jsonAttributes() {
    return ['employee', 'allowances', 'deductions'];
  }

  get timestamps() {
    return ['createdAt', 'updatedAt'];
  }
}
