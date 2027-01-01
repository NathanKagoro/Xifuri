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

  // Receipt Number
  showReceiptNumber: true,
  receiptNumberLabel: 'Receipt number',

  // Receipt Date
  showReceiptDate: true,
  receiptDateLabel: 'Date of Issue',

  // Customer address
  showCustomerAddress: true,

  // Company address
  showCompanyAddress: true,
  billedToLabel: 'Billed To',

  // Entries
  lineItemLabel: 'Item',
  lineRateLabel: 'Rate',
  lineTotalLabel: 'Total',

  // Subtotal
  showSubtotal: true,
  subtotalLabel: 'Subtotal',

  // Total
  showTotal: true,
  totalLabel: 'Total',

  // Terms & Conditions
  termsConditionsLabel: 'Terms & Conditions',
  showTermsConditions: true,

  // Customer Note
  customerNoteLabel: 'Customer Note',
  showCustomerNote: true,
};

export const fieldsGroups = [
  {
    label: tx('Header'),
    fields: [
      {
        labelKey: 'receiptNumberLabel',
        enableKey: 'showReceiptNumber',
        label: tx('Receipt Number'),
      },
      {
        labelKey: 'receiptDateLabel',
        enableKey: 'showReceiptDate',
        label: tx('Receipt Date'),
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
    label: tx('Statements'),
    fields: [
      {
        enableKey: 'showCustomerNote',
        labelKey: 'customerNoteLabel',
        label: tx('Customer Note'),
      },
      {
        enableKey: 'showTermsConditions',
        labelKey: 'termsConditionsLabel',
        label: tx('Terms & Conditions'),
      },
    ],
  },
];
