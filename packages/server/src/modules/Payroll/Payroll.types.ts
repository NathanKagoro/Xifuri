export enum PayrollAction {
  View = 'View',
  Edit = 'Edit',
}

/** How the PAYE of an employee is calculated. */
export const TAX_TYPES = ['resident', 'second_job', 'non_resident'] as const;
export type TaxType = (typeof TAX_TYPES)[number];

/** Whether the company pays the Skills Development Levy. */
export const SDL_MODES = ['auto', 'yes', 'no'] as const;
export type SdlMode = (typeof SDL_MODES)[number];

export type PayrollStatus = 'draft' | 'approved';

/** What is paid after a payroll is approved, each to someone else. */
export const PAYMENT_KINDS = [
  'salaries',
  'paye',
  'sdl',
  'nssf',
  'wcf',
  'student_loan',
  'other',
] as const;
export type PaymentKind = (typeof PAYMENT_KINDS)[number];

export interface Allowance {
  name: string;
  amount: number;
  /** Left out of PAYE, such as a refund of costs. */
  isTaxFree?: boolean;
}

export interface Deduction {
  name: string;
  amount: number;
  /** The account that it pays back, such as staff advances. */
  accountId?: number | null;
}

export interface PayeBand {
  /** The band starts above this monthly amount. */
  above: number;
  /** In percent. */
  rate: number;
}

/** All in percent, except the number of employees. */
export interface PayrollRates {
  paye: PayeBand[];
  secondJob: number;
  nonResident: number;
  nssfEmployee: number;
  nssfEmployer: number;
  sdl: number;
  sdlMinimumEmployees: number;
  wcf: number;
  studentLoan: number;
}
