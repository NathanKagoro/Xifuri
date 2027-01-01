import { tx } from '@/lang/locale';
export const initialValues = {
  templateName: '',

  // Colors
  primaryColor: '#2c3dd8',
  secondaryColor: '#2c3dd8',

  // Company logo.
  showCompanyLogo: true,
  companyLogoKey: '',
  companyLogoUri: '',

  // Address
  showCustomerAddress: true,
  showCompanyAddress: true,
  billedToLabel: 'Billed To',

  // Entries
  lineItemLabel: 'Item',
  lineRateLabel: 'Rate',
  lineTotalLabel: 'Total',

  // Total
  showTotal: true,
  totalLabel: 'Total',

  // Subtotal
  showSubtotal: true,
  subtotalLabel: 'Subtotal',

  // Customer Note.
  showCustomerNote: true,
  customerNoteLabel: 'Customer Note',

  // Terms & Conditions
  showTermsConditions: true,
  termsConditionsLabel: 'Terms & Conditions',

  // Date issue.
  creditNoteDateLabel: 'Issue of Date',
  showCreditNoteDate: true,

  // Credit Number.
  creditNoteNumberLabel: 'Credit Note #',
  showCreditNoteNumber: true,
};

export const fieldsGroups = [
  {
    label: tx('Header'),
    fields: [
      {
        labelKey: 'creditNoteDateLabel',
        enableKey: 'showCreditNoteDate',
        label: tx('Issue of Date'),
      },
      {
        labelKey: 'creditNoteNumberLabel',
        enableKey: 'showCreditNoteNumber',
        label: tx('Credit Note #'),
      },
      {
        enableKey: 'showCustomerAddress',
        labelKey: 'billedToLabel',
        label: tx('Bill To'),
      },
      {
        enableKey: 'showCompanyAddress',
        label: tx('Billed From'),
      },
    ],
  },
  {
    label: tx('Totals'),
    fields: [
      {
        labelKey: 'subtotalLabel',
        enableKey: 'showSubtotal',
        label: tx('Subtotal'),
      },
      { labelKey: 'totalLabel', enableKey: 'showTotal', label: tx('Total') },
    ],
  },
  {
    label: tx('Footer'),
    fields: [
      {
        labelKey: 'termsConditionsLabel',
        enableKey: 'showTermsConditions',
        label: tx('Terms & Conditions'),
      },
      {
        labelKey: 'customerNoteLabel',
        enableKey: 'showCustomerNote',
        label: tx('Customer Note'),
        labelPlaceholder: 'Customer Note',
      },
    ],
  },
];
