import intl from 'react-intl-universal';
import type { PayrollRun, Payslip } from '@/hooks/query/payroll';
import { downloadCsv, type CsvColumn } from '@/utils/csv';

type Column = CsvColumn<Payslip>;

const label = (key: string) => intl.get(`payroll.${key}`);

const sumAllowances = ({ allowances }: Payslip) =>
  allowances.reduce((total, { amount }) => total + amount, 0);

const getColumns = () => {
  const name: Column = {
    label: label('full_name'),
    value: ({ employee }) => employee.fullName,
  };
  const amount = (key: string, field: keyof Payslip): Column => ({
    label: label(key),
    value: (payslip) => payslip[field] as number,
  });
  const text = (key: string, field: keyof Payslip['employee']): Column => ({
    label: label(key),
    value: ({ employee }) => employee[field] as string,
  });
  const allowances: Column = {
    label: label('allowances'),
    value: sumAllowances,
  };

  return {
    all: [
      text('employee_no', 'employeeNo'),
      name,
      amount('basic_salary', 'basicSalary'),
      allowances,
      amount('gross', 'gross'),
      amount('taxable', 'taxable'),
      amount('nssf', 'nssfEmployee'),
      amount('paye', 'paye'),
      amount('student_loan', 'studentLoan'),
      amount('other_deductions', 'otherDeductions'),
      amount('net', 'net'),
      amount('nssf_employer', 'nssfEmployer'),
      amount('sdl', 'sdl'),
      amount('wcf', 'wcf'),
    ],
    paye: [
      text('tax_number', 'taxNumber'),
      name,
      amount('basic_salary', 'basicSalary'),
      allowances,
      amount('gross', 'gross'),
      amount('nssf', 'nssfEmployee'),
      amount('taxable', 'taxable'),
      amount('paye', 'paye'),
      amount('sdl', 'sdl'),
    ],
    nssf: [
      text('nssf_number', 'nssfNumber'),
      name,
      amount('gross', 'gross'),
      amount('nssf', 'nssfEmployee'),
      amount('nssf_employer', 'nssfEmployer'),
    ],
    bank: [
      name,
      text('bank_name', 'bankName'),
      text('bank_account', 'bankAccount'),
      amount('net', 'net'),
    ],
  };
};

export const LISTS = ['all', 'paye', 'nssf', 'bank'] as const;

/** Downloads a list of the payroll, for a return or for the bank. */
export const downloadList = (
  run: PayrollRun,
  list: (typeof LISTS)[number],
): void => {
  const rows =
    list === 'nssf'
      ? run.payslips.filter(({ nssfEmployer }) => nssfEmployer > 0)
      : run.payslips;

  downloadCsv(`payroll-${list}-${run.month}.csv`, getColumns()[list], rows);
};
