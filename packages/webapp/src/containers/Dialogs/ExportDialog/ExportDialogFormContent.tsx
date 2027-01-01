import { Button, Intent, Radio } from '@blueprintjs/core';
import { x } from '@xstyled/emotion';
import { Form, useFormikContext } from 'formik';
import * as FF from 'fp-ts/function';
import React from 'react';
import { ExportResources } from './constants';
import type { WithDialogActionsProps } from '@/containers/Dialog/withDialogActions';
import { FFormGroup, FRadioGroup, FSelect, Group } from '@/components';
import { NS } from '@/constants/classes';
import { DialogsName } from '@/constants/dialogs';
import { withDialogActions } from '@/containers/Dialog/withDialogActions';
import { tx } from '@/lang/locale';

interface ExportDialogFormContentValues {
  resource: string;
  format: string;
}

interface ExportDialogFormContentProps extends WithDialogActionsProps {}

function ExportDialogFormContentRoot({
  closeDialog,
}: ExportDialogFormContentProps): React.ReactElement {
  const { isSubmitting } = useFormikContext<ExportDialogFormContentValues>();
  const handleCancelBtnClick = () => {
    closeDialog(DialogsName.Export);
  };

  return (
    <Form>
      <x.div p="20px">
        <x.p className={`${NS}-text-muted`} mb="1.2rem">
          {tx('You can export data from Damana Accounting in CSV or XLSX format')}
        </x.p>

        <FFormGroup name={'resource'} label={tx('Select Resource')}>
          <x.div maxWidth="280px">
            <FSelect
              name={'resource'}
              items={ExportResources}
              popoverProps={{ minimal: true }}
            />
          </x.div>
        </FFormGroup>

        <FRadioGroup label={tx('Export As')} name={'format'}>
          <Radio value={'xlsx'}>{tx('XLSX (Microsoft Excel)')}</Radio>
          <Radio value={'csv'}>{tx('CSV (Comma Seperated Value)')}</Radio>
        </FRadioGroup>

        <x.div mt="1.6rem">
          <Group position={'right'} spacing={10}>
            <Button intent={Intent.NONE} onClick={handleCancelBtnClick}>
              {tx('Cancel')}
            </Button>
            <Button
              type={'submit'}
              intent={Intent.PRIMARY}
              loading={isSubmitting}
            >
              {tx('Export')}
            </Button>
          </Group>
        </x.div>
      </x.div>
    </Form>
  );
}

export const ExportDialogFormContent = FF.pipe(
  ExportDialogFormContentRoot,
  withDialogActions,
);
