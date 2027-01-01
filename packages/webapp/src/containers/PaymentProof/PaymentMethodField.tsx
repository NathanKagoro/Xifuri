import intl from 'react-intl-universal';
import { getPaymentMethodOptions } from './constants';
import { FFormGroup, FSelect } from '@/components';

/** How the money was paid. */
export function PaymentMethodField({ inline }: { inline?: boolean }) {
  return (
    <FFormGroup
      name={'paymentMethod'}
      label={intl.get('payment_proof.method')}
      inline={inline}
    >
      <FSelect
        name={'paymentMethod'}
        items={getPaymentMethodOptions()}
        valueAccessor={'value'}
        textAccessor={'text'}
        placeholder={intl.get('payment_proof.select_method')}
        popoverProps={{ minimal: true }}
        filterable={false}
      />
    </FFormGroup>
  );
}
