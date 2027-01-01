import intl from 'react-intl-universal';

export const PAYMENT_METHODS = [
  'mobile_money',
  'bank',
  'cheque',
  'cash',
  'card',
  'other',
] as const;

/** Retrieves the name of a payment method. */
export const getPaymentMethodLabel = (method?: string | null): string =>
  method && (PAYMENT_METHODS as readonly string[]).includes(method)
    ? intl.get(`payment_proof.method.${method}`)
    : method || '';

export const getPaymentMethodOptions = () =>
  PAYMENT_METHODS.map((value) => ({
    value,
    text: getPaymentMethodLabel(value),
  }));

/**
 * The common rates from 1 July 2026 (Finance Act 2026). They only fill in the
 * amount, which stays editable, so other rates can be used too.
 */
export const WITHHOLDING_TAX_RATES = [
  { rate: 5, label: 'withholding.rate.services' },
  { rate: 10, label: 'withholding.rate.rent' },
  { rate: 2, label: 'withholding.rate.government_goods' },
  { rate: 15, label: 'withholding.rate.royalties' },
];

export const WITHHOLDING_VAT_RATES = [
  { rate: 6, label: 'withholding.rate.vat_services' },
  { rate: 3, label: 'withholding.rate.vat_goods' },
];

export const defaultPaymentProofValues = {
  paymentMethod: '',
  withholdingTaxAmount: '' as number | string,
  withholdingVatAmount: '' as number | string,
  withholdingCertificateNo: '',
};

/** Transforms the payment proof fields of a form to the request. */
export const transformPaymentProofToRequest = (values: {
  paymentMethod?: string | null;
  withholdingTaxAmount?: number | string | null;
  withholdingVatAmount?: number | string | null;
  withholdingCertificateNo?: string | null;
}) => ({
  paymentMethod: values.paymentMethod || '',
  withholdingTaxAmount: Number(values.withholdingTaxAmount) || 0,
  withholdingVatAmount: Number(values.withholdingVatAmount) || 0,
  withholdingCertificateNo: values.withholdingCertificateNo || '',
});

/**
 * Retrieves the part of a document total that is not VAT, since withheld tax
 * is calculated on the amount before VAT.
 */
export const getNetRatio = (
  total?: number | string | null,
  taxAmount?: number | string | null,
): number => {
  const totalAmount = Number(total) || 0;

  return totalAmount > 0
    ? Math.max(0, 1 - (Number(taxAmount) || 0) / totalAmount)
    : 1;
};
