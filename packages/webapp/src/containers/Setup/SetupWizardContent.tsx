import { css } from '@emotion/css';
import { x } from '@xstyled/emotion';
import { SetupCongratsPage } from './SetupCongratsPage';
import { SetupInitializingForm } from './SetupInitializingForm';
import { SetupOrganizationPage } from './SetupOrganizationPage';
import { Stepper } from '@/components/Stepper';
import { tx } from '@/lang/locale';

interface SetupWizardContentProps {
  stepIndex: number;
  stepId: string;
}

const itemsClassName = css`
  padding: 40px 40px 20px;
`;

/**
 * Setup wizard content.
 */
export function SetupWizardContent({
  stepIndex,
  stepId,
}: SetupWizardContentProps) {
  return (
    <x.div w="100%" overflow="auto">
      <Stepper
        active={stepIndex}
        classNames={{
          items: itemsClassName,
        }}
      >
        <Stepper.Step label={tx('Organization')}>
          <SetupOrganizationPage />
        </Stepper.Step>

        <Stepper.Step label={tx('Initializing')}>
          <SetupInitializingForm />
        </Stepper.Step>

        <Stepper.Step label={tx('Congrats')}>
          <SetupCongratsPage />
        </Stepper.Step>
      </Stepper>
    </x.div>
  );
}
