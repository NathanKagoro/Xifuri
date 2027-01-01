import { sumBy } from 'lodash';
import type {
  Allowance,
  Deduction,
  PayeBand,
  PayrollRates,
  TaxType,
} from './Payroll.types';

interface PayslipInput {
  basicSalary: number;
  allowances: Allowance[];
  deductions: Deduction[];
  taxType: TaxType;
  paysNssf: boolean;
  hasStudentLoan: boolean;
  paysSdl: boolean;
}

export interface PayslipAmounts {
  gross: number;
  taxable: number;
  paye: number;
  nssfEmployee: number;
  nssfEmployer: number;
  studentLoan: number;
  otherDeductions: number;
  sdl: number;
  wcf: number;
  net: number;
}

/** To the cent, without the small errors of binary fractions. */
export const round = (amount: number): number =>
  Math.round((amount + Number.EPSILON) * 100) / 100;

const percent = (amount: number, rate: number) => round((amount * rate) / 100);

/** Each band only taxes the part of the pay that falls in it. */
export const calculateBands = (taxable: number, bands: PayeBand[]): number => {
  const sorted = [...bands].sort((a, b) => a.above - b.above);

  return round(
    sumBy(sorted, ({ above, rate }) => {
      const next = sorted.find((band) => band.above > above)?.above ?? Infinity;
      const inBand = Math.max(Math.min(taxable, next) - above, 0);

      return (inBand * rate) / 100;
    }),
  );
};

/** Calculates one month of one employee. */
export const calculatePayslip = (
  input: PayslipInput,
  rates: PayrollRates,
): PayslipAmounts => {
  const allowances = sumBy(input.allowances, 'amount') || 0;
  const taxFree =
    sumBy(
      input.allowances.filter(({ isTaxFree }) => isTaxFree),
      'amount',
    ) || 0;

  const gross = round(input.basicSalary + allowances);
  const nssfEmployee = input.paysNssf ? percent(gross, rates.nssfEmployee) : 0;

  // The flat tax of a non-resident is on the whole pay. The others first take
  // off what they paid to the NSSF.
  const taxable = round(
    Math.max(
      gross - taxFree - (input.taxType === 'non_resident' ? 0 : nssfEmployee),
      0,
    ),
  );
  const paye = {
    resident: () => calculateBands(taxable, rates.paye),
    second_job: () => percent(taxable, rates.secondJob),
    non_resident: () => percent(taxable, rates.nonResident),
  }[input.taxType]();

  const studentLoan = input.hasStudentLoan
    ? percent(input.basicSalary, rates.studentLoan)
    : 0;
  const otherDeductions = round(sumBy(input.deductions, 'amount') || 0);

  return {
    gross,
    taxable,
    paye,
    nssfEmployee,
    nssfEmployer: input.paysNssf ? percent(gross, rates.nssfEmployer) : 0,
    studentLoan,
    otherDeductions,
    sdl: input.paysSdl ? percent(gross, rates.sdl) : 0,
    wcf: percent(gross, rates.wcf),
    net: round(gross - nssfEmployee - paye - studentLoan - otherDeductions),
  };
};
