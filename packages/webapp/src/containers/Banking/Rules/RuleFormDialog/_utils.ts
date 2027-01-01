import { camelCase, get, upperFirst } from 'lodash';
import { MoneyCategoryPerCreditAccountRootType } from '@/constants/cashflowOptions';
import { tx } from '@/lang/locale';

export const initialValues = {
  name: '',
  applyIfAccountId: '',
  applyIfTransactionType: 'deposit',
  conditionsType: 'and',
  conditions: [
    {
      field: 'description',
      comparator: 'contains',
      value: '',
    },
  ],
  assignCategory: '',
  assignAccountId: '',
};

export interface RuleFormValues {
  name: string;
  applyIfAccountId: string | number | null;
  applyIfTransactionType: string;
  conditionsType: string;
  conditions: Array<{
    field: string;
    comparator: string;
    value: string;
  }>;
  assignCategory: string;
  assignAccountId: string;
}

export const TransactionTypeOptions = [
  { value: 'deposit', text: tx('Deposit') },
  { value: 'withdrawal', text: tx('Withdrawal') },
];
export const Fields = [
  { value: 'description', text: tx('Description') },
  { value: 'amount', text: tx('Amount') },
  { value: 'payee', text: tx('Payee') },
];

export const TextFieldConditions = [
  { value: 'contains', text: tx('Contains') },
  { value: 'equals', text: tx('Equals') },
  { value: 'not_contains', text: tx('Not Contains') },
];
export const NumberFieldConditions = [
  { value: 'equal', text: tx('Equal') },
  { value: 'bigger', text: tx('Bigger') },
  { value: 'bigger_or_equal', text: tx('Bigger or Equal') },
  { value: 'smaller', text: tx('Smaller') },
  { value: 'smaller_or_equal', text: tx('Smaller or Equal') },
];

export const FieldCondition = [
  ...TextFieldConditions,
  ...NumberFieldConditions,
];

export const AssignTransactionTypeOptions = [
  { value: 'expense', text: tx('Expense') },
];

export const getAccountRootFromMoneyCategory = (category: string): string[] => {
  const _category = upperFirst(camelCase(category));

  return get(MoneyCategoryPerCreditAccountRootType, _category) || [];
};

export const getFieldConditionsByFieldKey = (fieldKey?: string) => {
  switch (fieldKey) {
    case 'amount':
      return NumberFieldConditions;
    default:
      return TextFieldConditions;
  }
};

export const getDefaultFieldConditionByFieldKey = (fieldKey?: string) => {
  switch (fieldKey) {
    case 'amount':
      return 'bigger_or_equal';
    default:
      return 'contains';
  }
};
