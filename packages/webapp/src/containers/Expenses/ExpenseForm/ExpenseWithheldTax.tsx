import { useFormikContext } from 'formik';
import { sumBy } from 'lodash';
import intl from 'react-intl-universal';
import type { ExpenseFormValues } from './types';
import { FFormGroup, FInputGroup } from '@/components';
import { useEntriesTaxRates } from '@/containers/Entries/EntriesTax';
import { getNetRatio } from '@/containers/PaymentProof/constants';
import styles from '@/containers/PaymentProof/PaymentProof.module.scss';
import { WithheldTaxFields } from '@/containers/PaymentProof/WithheldTaxFields';

/** The tax withheld from an expense, such as rent paid on the spot. */
export function ExpenseWithheldTax() {
  const {
    values: { categories },
  } = useFormikContext<ExpenseFormValues>();
  const taxRates = useEntriesTaxRates();
  const total = sumBy(categories, (category) => Number(category.amount) || 0);

  // The amounts include their VAT.
  const taxAmount = sumBy(categories, (category) => {
    const amount = Number(category.amount) || 0;
    const taxRate = taxRates?.find(
      ({ id }) => id === Number(category.taxRateId),
    );
    const rate = Number(taxRate?.rate) || 0;

    return amount - amount / (1 + rate / 100);
  });

  return (
    <div className={styles.expense}>
      <WithheldTaxFields
        withheldBy={'company'}
        amount={total}
        netRatio={getNetRatio(total, taxAmount)}
      >
        <div className={styles.columns}>
          <FFormGroup
            name={'withholdingPayeeName'}
            label={intl.get('withholding.payee_name')}
          >
            <FInputGroup name={'withholdingPayeeName'} />
          </FFormGroup>
          <FFormGroup
            name={'withholdingPayeeTaxNumber'}
            label={intl.get('withholding.payee_tin')}
          >
            <FInputGroup name={'withholdingPayeeTaxNumber'} />
          </FFormGroup>
        </div>
      </WithheldTaxFields>
    </div>
  );
}
