import { ServiceError } from '@/modules/Items/ServiceError';
import { getWithheldTotal, WithheldPayment } from './splitWithheldEntries';

export const WITHHELD_AMOUNT_EXCEEDS_PAYMENT =
  'WITHHELD_AMOUNT_EXCEEDS_PAYMENT';

/**
 * The withheld tax is a part of the payment, so it can't be larger than it.
 */
export const validateWithheldAmount = (payment: WithheldPayment) => {
  if (getWithheldTotal(payment) > payment.amount) {
    throw new ServiceError(
      WITHHELD_AMOUNT_EXCEEDS_PAYMENT,
      'The withheld tax is more than the payment.',
    );
  }
};

/**
 * Picks the withheld amounts that are set, so an edit that leaves them out
 * keeps the saved ones.
 */
export const pickWithheld = (
  payment: Partial<WithheldPayment>,
): Pick<WithheldPayment, 'withholdingTaxAmount' | 'withholdingVatAmount'> => ({
  ...(payment.withholdingTaxAmount != null && {
    withholdingTaxAmount: payment.withholdingTaxAmount,
  }),
  ...(payment.withholdingVatAmount != null && {
    withholdingVatAmount: payment.withholdingVatAmount,
  }),
});
