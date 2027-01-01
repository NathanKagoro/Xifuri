import { Button, Intent } from '@blueprintjs/core';
import clsx from 'classnames';
import { useFormikContext } from 'formik';
import styles from './ImportFileActions.module.scss';
import { useImportFileContext } from './ImportFileProvider';
import type { ImportFileUploadValues } from './_types';
import { Group } from '@/components';
import { CLASSES } from '@/constants';
import { tx } from '@/lang/locale';

export function ImportFileUploadFooterActions() {
  const { isSubmitting } = useFormikContext<ImportFileUploadValues>();
  const { onCancelClick } = useImportFileContext();

  const handleCancelBtnClick = () => {
    onCancelClick && onCancelClick();
  };

  return (
    <div className={clsx(CLASSES.PAGE_FORM_FLOATING_ACTIONS, styles.root)}>
      <Group spacing={10}>
        <Button onClick={handleCancelBtnClick}>{tx('Cancel')}</Button>
        <Button type="submit" intent={Intent.PRIMARY} loading={isSubmitting}>
          {tx('Next')}
        </Button>
      </Group>
    </div>
  );
}
