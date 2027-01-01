import React from 'react';
import { FSuggest } from '../Forms';
import { tx } from '@/lang/locale';

type BranchSuggestFieldProps = React.ComponentProps<typeof FSuggest> & {
  items: unknown[];
};

export function BranchSuggestField(props: BranchSuggestFieldProps) {
  return (
    <FSuggest
      valueAccessor={'id'}
      labelAccessor={'code'}
      textAccessor={'name'}
      inputProps={{ placeholder: tx('Select a branch') }}
      {...props}
    />
  );
}
