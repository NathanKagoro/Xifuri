import { useFormikContext } from 'formik';
import { sumBy } from 'lodash';
import React from 'react';
import styled from 'styled-components';
import { EntriesActionsBar } from './EntriesActionBar';
import {
  aggregateItemEntriesTaxRates,
  assignEntriesTaxAmount,
  getShareAfterDiscount,
} from './utils';
import type { TaxRate } from '@bigcapital/sdk-ts';
import { FFormGroup, FSelect, TotalLine } from '@/components';
import { Features } from '@/constants';
import { InclusiveButtonOptions } from '@/containers/Sales/Invoices/InvoiceForm/constants';
import { useTaxRates } from '@/hooks/query/tax-rates';
import { useFeatureCan } from '@/hooks/state';
import { TaxType } from '@/interfaces/TaxRates';
import { tx } from '@/lang/locale';

type TaxableEntry = {
  amount?: string | number;
  taxRateId?: string | number;
  taxRate?: string | number;
  taxAmount?: string | number;
};

type TaxableFormValues = {
  currencyCode: string;
  inclusiveExclusiveTax: TaxType;
  discount?: string | number;
  discountType?: string;
  entries: TaxableEntry[];
};

/** Retrieves the tax rates of the organization when the tax feature is on. */
export function useEntriesTaxRates(): TaxRate[] | undefined {
  const { featureCan } = useFeatureCan();
  const { data } = useTaxRates({ enabled: featureCan(Features.SalesTax) });

  return data;
}

/** Retrieves the tax amount that is added on top of the form subtotal. */
export function useEntriesExclusiveTaxAmount(): number {
  const { values } = useFormikContext<TaxableFormValues>();

  return React.useMemo(
    () =>
      values.inclusiveExclusiveTax === TaxType.Exclusive
        ? sumBy(values.entries, (entry) => Number(entry.taxAmount) || 0) *
          getShareAfterDiscount(values)
        : 0,
    [values],
  );
}

/** Lets the user choose whether the line prices include the tax. */
export function EntriesTaxActions() {
  const { featureCan } = useFeatureCan();
  const { values, setValues } = useFormikContext<TaxableFormValues>();

  /** Recalculates the lines tax when the choice changes. */
  const handleItemSelect = (item: { key: TaxType }) => {
    setValues({
      ...values,
      inclusiveExclusiveTax: item.key,
      entries: assignEntriesTaxAmount(
        item.key === TaxType.Inclusive,
        values.entries,
      ),
    });
  };

  if (!featureCan(Features.SalesTax)) {
    return null;
  }
  return (
    <EntriesActionsBar>
      <InclusiveFormGroup
        name={'inclusiveExclusiveTax'}
        label={tx('Amounts are')}
        inline={true}
      >
        <FSelect
          name={'inclusiveExclusiveTax'}
          items={InclusiveButtonOptions}
          textAccessor={'label'}
          labelAccessor={() => ''}
          valueAccessor={'key'}
          popoverProps={{ minimal: true, usePortal: true, inline: false }}
          buttonProps={{ small: true }}
          onItemSelect={handleItemSelect}
          filterable={false}
        />
      </InclusiveFormGroup>
    </EntriesActionsBar>
  );
}

/** Lists the tax totals of the form lines, grouped by tax rate. */
export function EntriesTaxTotalLines() {
  const { values } = useFormikContext<TaxableFormValues>();
  const taxRates = useEntriesTaxRates();

  const taxEntries = React.useMemo(
    () =>
      taxRates
        ? aggregateItemEntriesTaxRates(values.currencyCode, taxRates)(
            values.entries,
            getShareAfterDiscount(values),
          )
        : [],
    [taxRates, values],
  );
  return (
    <>
      {taxEntries.map((tax) => (
        <TotalLine
          key={tax.taxRateId}
          title={tax.label}
          value={tax.taxAmountFormatted}
        />
      ))}
    </>
  );
}

const InclusiveFormGroup = styled(FFormGroup)`
  margin-left: auto;
`;
