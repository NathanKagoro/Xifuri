import { Classes } from '@blueprintjs/core';
import { SendMailViewHeader } from '../SendMailViewDrawer/SendMailViewHeader';
import { SendMailViewLayout } from '../SendMailViewDrawer/SendMailViewLayout';
import { EstimateSendMailBoot } from './EstimateSendMailBoot';
import { EstimateSendMailForm } from './EstimateSendMailForm';
import { EstimateSendMailPreviewTabs } from './EstimateSendMailPreview';
import { EstimateSendMailFields } from './EstimateSnedMailFields';
import { Stack } from '@/components';
import { tx } from '@/lang/locale';

export function EstimateSendMailContent() {
  return (
    <Stack className={Classes.DRAWER_BODY}>
      <EstimateSendMailBoot>
        <EstimateSendMailForm>
          <SendMailViewLayout
            header={<SendMailViewHeader label={tx('Send Estimate Mail')} />}
            fields={<EstimateSendMailFields />}
            preview={<EstimateSendMailPreviewTabs />}
          />
        </EstimateSendMailForm>
      </EstimateSendMailBoot>
    </Stack>
  );
}
