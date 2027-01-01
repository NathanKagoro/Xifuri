import { Button, Classes, Intent } from '@blueprintjs/core';
import { useFormikContext } from 'formik';
import * as FF from 'fp-ts/function';
import { DialogsName } from '@/constants/dialogs';
import {
  withDialogActions,
  WithDialogActionsProps,
} from '@/containers/Dialog/withDialogActions';
import { tx } from '@/lang/locale';

function TaxRateFormDialogFormFooterRoot({
  closeDialog,
}: Pick<WithDialogActionsProps, 'closeDialog'>) {
  const { isSubmitting } = useFormikContext();

  const handleClose = () => {
    closeDialog(DialogsName.TaxRateForm);
  };

  return (
    <div className={Classes.DIALOG_FOOTER}>
      <div className={Classes.DIALOG_FOOTER_ACTIONS}>
        <Button
          disabled={isSubmitting}
          onClick={handleClose}
          style={{ minWidth: '75px' }}
        >
          {tx('Close')}
        </Button>

        <Button
          intent={Intent.PRIMARY}
          loading={isSubmitting}
          style={{ minWidth: '95px' }}
          type="submit"
        >
          {tx('Submit')}
        </Button>
      </div>
    </div>
  );
}

export const TaxRateFormDialogFormFooter = FF.pipe(
  TaxRateFormDialogFormFooterRoot,
  withDialogActions,
);
