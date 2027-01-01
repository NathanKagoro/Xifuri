import { ControlGroup, HTMLSelect, Switch } from '@blueprintjs/core';
import { useFormikContext } from 'formik';
import React from 'react';
import intl from 'react-intl-universal';
import {
  defaultPaymentProofValues,
  WITHHOLDING_TAX_RATES,
  WITHHOLDING_VAT_RATES,
} from './constants';
import styles from './PaymentProof.module.scss';
import {
  FFormGroup,
  FInputGroup,
  FMoneyInputGroup,
  FormattedMessage as T,
  Money,
} from '@/components';

type WithheldValues = typeof defaultPaymentProofValues & {
  amount?: number | string;
  currencyCode?: string;
};

interface WithheldTaxFieldsProps {
  /** Whether the customer withheld the tax, or this company does. */
  withheldBy: 'customer' | 'company';
  /** The part of the payment that is not VAT. */
  netRatio?: number;
  inline?: boolean;
  /** The amount paid, when the form has no amount field. */
  amount?: number;
  children?: React.ReactNode;
}

/**
 * The tax withheld from a payment. Stays closed until it is needed, since
 * most payments have none.
 */
export function WithheldTaxFields({
  withheldBy,
  netRatio,
  inline,
  amount: givenAmount,
  children,
}: WithheldTaxFieldsProps) {
  const { values, setValues, setFieldValue } =
    useFormikContext<WithheldValues>();
  const taxAmount = Number(values.withholdingTaxAmount) || 0;
  const vatAmount = Number(values.withholdingVatAmount) || 0;
  const amount = givenAmount ?? (Number(values.amount) || 0);
  const withheld = taxAmount + vatAmount;
  const [isOpen, setIsOpen] = React.useState(withheld > 0);

  // Opens once the amounts of a saved payment are loaded.
  React.useEffect(() => {
    if (withheld > 0) setIsOpen(true);
  }, [withheld]);

  const handleSwitch = (event: React.FormEvent<HTMLInputElement>) => {
    const isChecked = event.currentTarget.checked;
    setIsOpen(isChecked);

    if (!isChecked) {
      setValues({
        ...values,
        withholdingTaxAmount: '',
        withholdingVatAmount: '',
        withholdingCertificateNo: '',
      });
    }
  };

  const renderAmount = (
    name: 'withholdingTaxAmount' | 'withholdingVatAmount',
    label: string,
    rates: typeof WITHHOLDING_TAX_RATES,
  ) => (
    <FFormGroup name={name} label={intl.get(label)} inline={inline}>
      <ControlGroup fill>
        {netRatio !== undefined && (
          <HTMLSelect
            value={''}
            aria-label={intl.get('withholding.fill_by_rate')}
            className={styles.rate}
            onChange={(event) =>
              setFieldValue(
                name,
                Math.round(
                  amount * netRatio * (Number(event.target.value) / 100),
                ),
              )
            }
          >
            <option value={''} disabled>
              {intl.get('withholding.fill_by_rate')}
            </option>
            {rates.map(({ rate, label: rateLabel }) => (
              <option key={rate} value={rate}>
                {`${rate}% ${intl.get(rateLabel)}`}
              </option>
            ))}
          </HTMLSelect>
        )}
        <FMoneyInputGroup name={name} minimal={true} />
      </ControlGroup>
    </FFormGroup>
  );

  return (
    <div data-testid={'withheld-tax'}>
      <Switch
        checked={isOpen}
        onChange={handleSwitch}
        label={intl.get(`withholding.switch.${withheldBy}`)}
      />
      {isOpen && (
        <>
          <div className={inline ? undefined : styles.columns}>
            {renderAmount(
              'withholdingTaxAmount',
              'withholding.tax_amount',
              WITHHOLDING_TAX_RATES,
            )}
            {renderAmount(
              'withholdingVatAmount',
              'withholding.vat_amount',
              WITHHOLDING_VAT_RATES,
            )}
          </div>
          <FFormGroup
            name={'withholdingCertificateNo'}
            label={intl.get('withholding.certificate_no')}
            inline={inline}
          >
            <FInputGroup name={'withholdingCertificateNo'} />
          </FFormGroup>
          {children}
          {withheld > amount ? (
            <p role={'alert'} className={styles.error}>
              <T id={'withholding.too_much'} />
            </p>
          ) : (
            <p data-testid={'bank-amount'}>
              <T id={`withholding.bank_amount.${withheldBy}`} />{' '}
              <strong>
                <Money
                  amount={amount - withheld}
                  currency={values.currencyCode}
                />
              </strong>
            </p>
          )}
        </>
      )}
    </div>
  );
}
