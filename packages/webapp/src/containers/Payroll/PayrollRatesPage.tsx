import {
  Button,
  FormGroup,
  HTMLTable,
  InputGroup,
  Intent,
  Spinner,
} from '@blueprintjs/core';
import React, { useState } from 'react';
import intl from 'react-intl-universal';
import styles from './Payroll.module.scss';
import { formatMonth, showError, showSuccess } from './utils';
import { Can, DashboardPageContent, MoneyInputGroup } from '@/components';
import { AbilitySubject, PayrollAction } from '@/constants/abilityOption';
import {
  useDeletePayrollRates,
  usePayrollRates,
  useSavePayrollRates,
  type DatedRates,
  type PayrollRates,
} from '@/hooks/query/payroll';

const FIELDS = [
  'secondJob',
  'nonResident',
  'nssfEmployee',
  'nssfEmployer',
  'sdl',
  'sdlMinimumEmployees',
  'wcf',
  'studentLoan',
] as const;

const toKey = (field: string) =>
  `payroll.rate.${field.replace(/[A-Z]/g, (letter) => `_${letter.toLowerCase()}`)}`;

/** The rates by month. New ones only count from their month on. */
export function PayrollRatesPage() {
  const { data: rates, isLoading } = usePayrollRates();
  const { mutateAsync: deleteRates } = useDeletePayrollRates();

  if (isLoading || !rates) return <Spinner />;
  return (
    <DashboardPageContent>
      <div className={styles.page}>
        <p className={styles.intro}>{intl.get('payroll.rates_help')}</p>
        <RatesForm key={rates[0].effectiveFrom} newest={rates[0]} />

        <h3>{intl.get('payroll.saved_rates')}</h3>
        <HTMLTable>
          <tbody>
            {rates.map(({ id, effectiveFrom, rates: saved }) => (
              <tr key={id ?? effectiveFrom}>
                <td>
                  {intl.get('payroll.from_month', {
                    month: formatMonth(effectiveFrom.slice(0, 7)),
                  })}
                </td>
                <td>
                  PAYE {saved.paye.map(({ rate }) => `${rate}%`).join(', ')}.
                  NSSF {saved.nssfEmployee}% + {saved.nssfEmployer}%. SDL{' '}
                  {saved.sdl}%. WCF {saved.wcf}%.
                </td>
                <td>
                  {id && (
                    <Can I={PayrollAction.Edit} a={AbilitySubject.Payroll}>
                      <Button
                        small
                        minimal
                        intent={Intent.DANGER}
                        text={intl.get('payroll.delete')}
                        onClick={() => deleteRates({ id }).catch(showError)}
                      />
                    </Can>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </HTMLTable>
      </div>
    </DashboardPageContent>
  );
}

function RatesForm({ newest }: { newest: DatedRates }) {
  const { mutateAsync: saveRates, isPending } = useSavePayrollRates();
  const [month, setMonth] = useState('');
  const [bands, setBands] = useState(
    newest.rates.paye.map(({ above, rate }) => ({
      above: String(above),
      rate: String(rate),
    })),
  );
  const [values, setValues] = useState(
    () =>
      Object.fromEntries(
        FIELDS.map((field) => [field, String(newest.rates[field])]),
      ) as Record<(typeof FIELDS)[number], string>,
  );
  const setBand = (index: number, change: Partial<(typeof bands)[number]>) =>
    setBands(
      bands.map((band, at) => (at === index ? { ...band, ...change } : band)),
    );

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    try {
      await saveRates({
        effectiveFrom: month,
        rates: {
          ...(Object.fromEntries(
            FIELDS.map((field) => [field, Number(values[field])]),
          ) as unknown as PayrollRates),
          paye: bands.map(({ above, rate }) => ({
            above: Number(above),
            rate: Number(rate),
          })),
        },
      });
      showSuccess('payroll.rates_saved');
    } catch (error) {
      showError(error);
    }
  };

  return (
    <form onSubmit={handleSubmit}>
      <FormGroup label={intl.get('payroll.rates_from')} labelFor="rates-month">
        <InputGroup
          id="rates-month"
          type="month"
          required
          style={{ maxWidth: 220 }}
          value={month}
          onChange={(event) => setMonth(event.target.value)}
        />
      </FormGroup>
      <div className={styles.bands}>
        <strong>{intl.get('payroll.paye_above')}</strong>
        <strong>PAYE %</strong>
        <span />
        {bands.map((band, index) => (
          <React.Fragment key={index}>
            <MoneyInputGroup
              aria-label={intl.get('payroll.paye_above')}
              value={band.above}
              onChange={(value?: string) =>
                setBand(index, { above: value ?? '' })
              }
            />
            <InputGroup
              type="number"
              min={0}
              max={100}
              step="any"
              required
              aria-label="PAYE %"
              value={band.rate}
              onChange={(event) => setBand(index, { rate: event.target.value })}
            />
            <Button
              minimal
              icon="cross"
              disabled={bands.length === 1}
              aria-label={intl.get('payroll.remove')}
              onClick={() => setBands(bands.filter((_, at) => at !== index))}
            />
          </React.Fragment>
        ))}
      </div>
      <Button
        small
        icon="plus"
        text={intl.get('payroll.add_band')}
        onClick={() => setBands([...bands, { above: '', rate: '' }])}
        style={{ marginBottom: 20 }}
      />
      <div className={styles.fields}>
        {FIELDS.map((field) => (
          <FormGroup
            key={field}
            label={intl.get(toKey(field))}
            labelFor={`rates-${field}`}
          >
            <InputGroup
              id={`rates-${field}`}
              type="number"
              min={0}
              step="any"
              required
              value={values[field]}
              onChange={(event) =>
                setValues({ ...values, [field]: event.target.value })
              }
            />
          </FormGroup>
        ))}
      </div>
      <Can I={PayrollAction.Edit} a={AbilitySubject.Payroll}>
        <Button
          type="submit"
          intent={Intent.PRIMARY}
          loading={isPending}
          text={intl.get('save')}
          style={{ marginBottom: 32 }}
        />
      </Can>
    </form>
  );
}
