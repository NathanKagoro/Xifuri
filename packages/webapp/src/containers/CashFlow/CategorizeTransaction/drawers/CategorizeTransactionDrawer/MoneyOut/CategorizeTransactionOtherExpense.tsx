import { Position } from '@blueprintjs/core';
import React from 'react';
import { useCategorizeTransactionBoot } from '../CategorizeTransactionBoot';
import { CategorizeTransactionBranchField } from '../CategorizeTransactionBranchField';
import {
  AccountsSelect,
  FDateInput,
  FFormGroup,
  FInputGroup,
  FTextArea,
  Icon,
} from '@/components';
import { useDateInputFormatter } from '@/hooks';
import { tx } from '@/lang/locale';

export function CategorizeTransactionOtherExpense() {
  const { accounts } = useCategorizeTransactionBoot();
  const dateInputFormatter = useDateInputFormatter();

  if (!accounts) {
    return null;
  }
  return (
    <>
      <FFormGroup name={'date'} label={tx('Date')} fastField inline>
        <FDateInput
          name={'date'}
          popoverProps={{ position: Position.BOTTOM, minimal: true }}
          {...dateInputFormatter}
          inputProps={{ fill: true, leftElement: <Icon icon={'date-range'} /> }}
        />
      </FFormGroup>

      <FFormGroup
        name={'debitAccountId'}
        label={tx('Payment Account')}
        fastField={true}
        inline
      >
        <AccountsSelect
          name={'debitAccountId'}
          items={accounts}
          fastField
          fill
          allowCreate
          disabled
        />
      </FFormGroup>

      <FFormGroup
        name={'creditAccountId'}
        label={tx('Expense Account')}
        fastField={true}
        inline
      >
        <AccountsSelect
          name={'creditAccountId'}
          items={accounts}
          filterByRootTypes={['expense']}
          fastField
          fill
          allowCreate
        />
      </FFormGroup>

      <FFormGroup
        name={'referenceNo'}
        label={tx('Reference No.')}
        fastField
        inline
      >
        <FInputGroup name={'referenceNo'} fill />
      </FFormGroup>

      <FFormGroup
        name={'description'}
        label={tx('Description')}
        fastField
        inline
      >
        <FTextArea
          name={'description'}
          autoResize={true}
          large={true}
          fill={true}
        />
      </FFormGroup>

      <CategorizeTransactionBranchField />
    </>
  );
}
