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

  // Top details.
  showEstimateNumber: true,
  estimateNumberLabel: 'Estimate number',

  estimateDateLabel: 'Date of Issue',
  showEstimateDate: true,

  showExpirationDate: true,
  expirationDateLabel: 'Expiration Date',

  // Customer address
  showCustomerAddress: true,

  // Company address
  showCompanyAddress: true,
  billedToLabel: 'Billed To',

  // Entries
  lineItemLabel: 'Item',
  lineRateLabel: 'Rate',
  lineTotalLabel: 'Total',

  // Totals
  showSubtotal: true,
  subtotalLabel: 'Subtotal',

  showTotal: true,
  totalLabel: 'Total',

  // Statements
  showCustomerNote: true,
  customerNoteLabel: 'Customer Note',

  // Terms & Conditions
  showTermsConditions: true,
  termsConditionsLabel: 'Terms & Conditions',
};

export const fieldsGroups = [
  {
    label: tx('Header'),
    fields: [
      {
        labelKey: 'estimateNumberLabel',
        enableKey: 'showEstimateNumber',
        label: tx('Estimate No.'),
      },
      {
        labelKey: 'estimateDateLabel',
        enableKey: 'showEstimateDate',
        label: tx('Issue Date'),
      },
      {
        labelKey: 'expirationDateLabel',
        enableKey: 'showExpirationDate',
        label: tx('Expiration Date'),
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
        label: tx('Statement'),
        labelPlaceholder: 'Statement',
      },
    ],
  },
];
