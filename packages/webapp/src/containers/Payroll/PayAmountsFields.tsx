import {
  Button,
  Checkbox,
  FormGroup,
  HTMLSelect,
  InputGroup,
} from '@blueprintjs/core';
import intl from 'react-intl-universal';
import styles from './Payroll.module.scss';
import type { PayAmounts } from '@/hooks/query/payroll';
import { MoneyInputGroup } from '@/components';
import { useAccounts } from '@/hooks/query';

interface AllowanceLine {
  name: string;
  amount: string;
  isTaxFree: boolean;
}

interface DeductionLine {
  name: string;
  amount: string;
  accountId: string;
}

/** The amounts as they are typed. */
export interface PayAmountsValues {
  basicSalary: string;
  allowances: AllowanceLine[];
  deductions: DeductionLine[];
}

export const toPayAmountsValues = (pay?: PayAmounts): PayAmountsValues => ({
  basicSalary: pay ? String(pay.basicSalary) : '',
  allowances: (pay?.allowances ?? []).map((line) => ({
    name: line.name,
    amount: String(line.amount),
    isTaxFree: !!line.isTaxFree,
  })),
  deductions: (pay?.deductions ?? []).map((line) => ({
    name: line.name,
    amount: String(line.amount),
    accountId: String(line.accountId ?? ''),
  })),
});

/** Leaves out the lines that were not filled in. */
export const toPayAmounts = (values: PayAmountsValues): PayAmounts => ({
  basicSalary: Number(values.basicSalary) || 0,
  allowances: values.allowances
    .filter(({ name, amount }) => name.trim() && Number(amount) > 0)
    .map(({ name, amount, isTaxFree }) => ({
      name: name.trim(),
      amount: Number(amount),
      isTaxFree,
    })),
  deductions: values.deductions
    .filter(({ name, amount }) => name.trim() && Number(amount) > 0)
    .map(({ name, amount, accountId }) => ({
      name: name.trim(),
      amount: Number(amount),
      ...(accountId && { accountId: Number(accountId) }),
    })),
});

/** A line with a name needs an amount, and the other way around. */
export const hasHalfLine = ({ allowances, deductions }: PayAmountsValues) =>
  [...allowances, ...deductions].some(
    ({ name, amount }) => !!name.trim() !== Number(amount) > 0,
  );

interface PayAmountsFieldsProps {
  values: PayAmountsValues;
  onChange: (values: PayAmountsValues) => void;
}

/** The pay of an employee: the salary, and what is added and taken off. */
export function PayAmountsFields({ values, onChange }: PayAmountsFieldsProps) {
  const { data: accounts } = useAccounts();

  const replace = <T,>(lines: T[], index: number, change: Partial<T>) =>
    lines.map((line, at) => (at === index ? { ...line, ...change } : line));

  const setAllowance = (index: number, change: Partial<AllowanceLine>) =>
    onChange({
      ...values,
      allowances: replace(values.allowances, index, change),
    });
  const setDeduction = (index: number, change: Partial<DeductionLine>) =>
    onChange({
      ...values,
      deductions: replace(values.deductions, index, change),
    });
  const remove = (key: 'allowances' | 'deductions', index: number) =>
    onChange({
      ...values,
      [key]: (values[key] as unknown[]).filter((_, at) => at !== index),
    });

  return (
    <>
      <FormGroup
        label={intl.get('payroll.basic_salary')}
        labelFor="payroll-basic"
      >
        <MoneyInputGroup
          id="payroll-basic"
          value={values.basicSalary}
          onChange={(value?: string) =>
            onChange({ ...values, basicSalary: value ?? '' })
          }
        />
      </FormGroup>

      <div className={styles.lines}>
        <h4>{intl.get('payroll.allowances')}</h4>
        {values.allowances.map((line, index) => (
          <div key={index} className={styles.line}>
            <InputGroup
              aria-label={intl.get('payroll.allowance_name')}
              placeholder={intl.get('payroll.allowance_example')}
              value={line.name}
              onChange={(event) =>
                setAllowance(index, { name: event.target.value })
              }
            />
            <MoneyInputGroup
              aria-label={intl.get('payroll.amount')}
              value={line.amount}
              onChange={(value?: string) =>
                setAllowance(index, { amount: value ?? '' })
              }
            />
            <Checkbox
              label={intl.get('payroll.tax_free')}
              checked={line.isTaxFree}
              onChange={() =>
                setAllowance(index, { isTaxFree: !line.isTaxFree })
              }
            />
            <Button
              minimal
              icon="cross"
              aria-label={intl.get('payroll.remove')}
              onClick={() => remove('allowances', index)}
            />
          </div>
        ))}
        <Button
          small
          icon="plus"
          text={intl.get('payroll.add_allowance')}
          onClick={() =>
            onChange({
              ...values,
              allowances: [
                ...values.allowances,
                { name: '', amount: '', isTaxFree: false },
              ],
            })
          }
        />
      </div>

      <div className={styles.lines}>
        <h4>{intl.get('payroll.deductions')}</h4>
        {values.deductions.map((line, index) => (
          <div key={index} className={styles.line}>
            <InputGroup
              aria-label={intl.get('payroll.deduction_name')}
              placeholder={intl.get('payroll.deduction_example')}
              value={line.name}
              onChange={(event) =>
                setDeduction(index, { name: event.target.value })
              }
            />
            <MoneyInputGroup
              aria-label={intl.get('payroll.amount')}
              value={line.amount}
              onChange={(value?: string) =>
                setDeduction(index, { amount: value ?? '' })
              }
            />
            <HTMLSelect
              aria-label={intl.get('payroll.deduction_account')}
              value={line.accountId}
              onChange={(event) =>
                setDeduction(index, { accountId: event.target.value })
              }
            >
              <option value="">{intl.get('payroll.pay_to_others')}</option>
              {accounts
                ?.filter(
                  ({ accountType }) =>
                    !['accounts-receivable', 'accounts-payable'].includes(
                      String(accountType),
                    ),
                )
                .map(({ id, name }) => (
                  <option key={id} value={id}>
                    {name}
                  </option>
                ))}
            </HTMLSelect>
            <Button
              minimal
              icon="cross"
              aria-label={intl.get('payroll.remove')}
              onClick={() => remove('deductions', index)}
            />
          </div>
        ))}
        <Button
          small
          icon="plus"
          text={intl.get('payroll.add_deduction')}
          onClick={() =>
            onChange({
              ...values,
              deductions: [
                ...values.deductions,
                { name: '', amount: '', accountId: '' },
              ],
            })
          }
        />
      </div>
    </>
  );
}
