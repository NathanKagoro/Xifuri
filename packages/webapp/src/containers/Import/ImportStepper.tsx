import { ImportFileMapping } from './ImportFileMapping';
import { ImportFilePreview } from './ImportFilePreview';
import { useImportFileContext } from './ImportFileProvider';
import { ImportFileUploadStep } from './ImportFileUploadStep';
import styles from './ImportStepper.module.scss';
import { Stepper } from '@/components/Stepper';
import { tx } from '@/lang/locale';

export function ImportStepper() {
  const { step } = useImportFileContext();

  return (
    <Stepper
      active={step}
      classNames={{
        content: styles.content,
        items: styles.items,
      }}
    >
      <Stepper.Step label={tx('File Upload')}>
        <ImportFileUploadStep />
      </Stepper.Step>

      <Stepper.Step label={tx('Mapping')}>
        <ImportFileMapping />
      </Stepper.Step>

      <Stepper.Step label={tx('Results')}>
        <ImportFilePreview />
      </Stepper.Step>
    </Stepper>
  );
}
