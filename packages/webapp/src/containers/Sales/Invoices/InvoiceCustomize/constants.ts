import { tx } from '@/lang/locale';
export const MANAGE_LINK_URL = '/preferences/payment-methods';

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
  showInvoiceNumber: true,
  invoiceNumberLabel: 'Invoice number',

  // Issue date
  showDateIssue: true,
  dateIssueLabel: 'Date of Issue',

  // Due date.
  showDueDate: true,
  dueDateLabel: 'Due Date',

  // Addresses
  showCustomerAddress: true,
  showCompanyAddress: true,
  billedToLabel: 'Billed To',

  // Entries
  lineItemLabel: 'Item',
  lineRateLabel: 'Rate',
  lineTotalLabel: 'Total',

  // Totals
  showSubtotal: true,
  subtotalLabel: 'Subtotal',

  // Discount
  showDiscount: true,
  discountLabel: 'Discount',

  showTaxes: true,

  showTotal: true,
  totalLabel: 'Total',

  paymentMadeLabel: 'Payment Made',
  showPaymentMade: true,

  // Due amount
  dueAmountLabel: 'Due Amount',
  showDueAmount: true,

  // Footer paragraphs.
  termsConditionsLabel: 'Terms & Conditions',
  showTermsConditions: true,

  // Statement
  statementLabel: 'Statement',
  showStatement: true,
};

export const fieldsGroups = [
  {
    label: tx('Header'),
    fields: [
      {
        labelKey: 'invoiceNumberLabel',
        enableKey: 'showInvoiceNumber',
        label: tx('Invoice No.'),
      },
      {
        labelKey: 'dateIssueLabel',
        enableKey: 'showDateIssue',
        label: tx('Issue Date'),
      },
      {
        labelKey: 'dueDateLabel',
        enableKey: 'showDueDate',
        label: tx('Due Date'),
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
      {
        labelKey: 'discountLabel',
        enableKey: 'showDiscount',
        label: tx('Discount'),
      },
      { enableKey: 'showTaxes', label: tx('Taxes') },
      { labelKey: 'totalLabel', enableKey: 'showTotal', label: tx('Total') },
      {
        labelKey: 'paymentMadeLabel',
        enableKey: 'showPaymentMade',
        label: tx('Payment Made'),
      },
      {
        labelKey: 'dueAmountLabel',
        enableKey: 'showDueAmount',
        label: tx('Due Amount'),
      },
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
        labelKey: 'statementLabel',
        enableKey: 'showStatement',
        label: tx('Statement'),
        labelPlaceholder: 'Statement',
      },
    ],
  },
];
