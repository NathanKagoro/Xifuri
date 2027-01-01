import { calculateBands, calculatePayslip } from './calculatePayslip';
import { BUILT_IN_RATES, findRates } from './payrollRates';

const { rates } = BUILT_IN_RATES[0];

const calculate = (overrides: object = {}) =>
  calculatePayslip(
    {
      basicSalary: 2000000,
      allowances: [],
      deductions: [],
      taxType: 'resident',
      paysNssf: true,
      hasStudentLoan: false,
      paysSdl: true,
      ...overrides,
    },
    rates,
  );

describe('calculateBands', () => {
  // The fixed amounts of the TRA table: 20,000, 68,000 and 128,000.
  it.each([
    [0, 0],
    [270000, 0],
    [270001, 0.08],
    [520000, 20000],
    [520001, 20000.2],
    [760000, 68000],
    [760001, 68000.25],
    [1000000, 128000],
    [1000001, 128000.3],
    [1800000, 368000],
  ])('taxes %d with %d', (taxable, paye) => {
    expect(calculateBands(taxable, rates.paye)).toBeCloseTo(paye, 2);
  });
});

describe('calculatePayslip', () => {
  it('takes the NSSF off before the PAYE', () => {
    expect(calculate()).toEqual({
      gross: 2000000,
      taxable: 1800000,
      paye: 368000,
      nssfEmployee: 200000,
      nssfEmployer: 200000,
      studentLoan: 0,
      otherDeductions: 0,
      sdl: 70000,
      wcf: 10000,
      net: 1432000,
    });
  });

  it('leaves a tax-free allowance out of the PAYE only', () => {
    const payslip = calculate({
      basicSalary: 1000000,
      allowances: [
        { name: 'House', amount: 200000 },
        { name: 'Fuel refund', amount: 100000, isTaxFree: true },
      ],
    });
    expect(payslip.gross).toBe(1300000);
    expect(payslip.nssfEmployee).toBe(130000);
    expect(payslip.taxable).toBe(1070000);
    expect(payslip.paye).toBe(149000);
  });

  it('takes the student loan from the basic salary', () => {
    const payslip = calculate({
      basicSalary: 1000000,
      allowances: [{ name: 'House', amount: 500000 }],
      deductions: [{ name: 'Advance', amount: 50000 }],
      hasStudentLoan: true,
    });
    expect(payslip.studentLoan).toBe(150000);
    expect(payslip.net).toBe(1500000 - 150000 - payslip.paye - 150000 - 50000);
  });

  it('taxes a second job and a non-resident at one rate', () => {
    expect(calculate({ taxType: 'second_job' }).paye).toBe(540000);
    expect(calculate({ taxType: 'non_resident' }).paye).toBe(300000);
  });

  it('charges no NSSF or SDL when they do not apply', () => {
    const payslip = calculate({ paysNssf: false, paysSdl: false });
    expect([payslip.nssfEmployee, payslip.nssfEmployer, payslip.sdl]).toEqual([
      0, 0, 0,
    ]);
    expect(payslip.taxable).toBe(2000000);
  });
});

describe('findRates', () => {
  const newer = { effectiveFrom: '2027-07-01', rates: { ...rates, sdl: 3 } };
  const all = [newer, ...BUILT_IN_RATES];

  it('uses the newest rates that apply to the month', () => {
    expect(findRates('2027-06-01', all)?.rates.sdl).toBe(3.5);
    expect(findRates('2027-07-01', all)?.rates.sdl).toBe(3);
    expect(findRates('2023-06-01', all)).toBeUndefined();
  });
});
