import { Tab } from '@blueprintjs/core';
import { lazy } from 'react';
import { Suspense } from 'react';
import { SendMailViewPreviewTabs } from '../../Estimates/SendMailViewDrawer/SendMailViewPreviewTabs';
import { tx } from '@/lang/locale';

const CreditNoteSendPdfPreviewConnected = lazy(() =>
  import('./CreditNoteSendPdfPreviewConnected').then((module) => ({
    default: module.CreditNoteSendPdfPreviewConnected,
  })),
);
const CreditNoteSendMailReceiptPreview = lazy(() =>
  import('./CreditNoteSendMailReceiptPreview').then((module) => ({
    default: module.CreditNoteSendMailReceiptPreview,
  })),
);

export function CreditNoteSendMailPreviewTabs() {
  return (
    <SendMailViewPreviewTabs>
      <Tab
        id={'email-preview'}
        title={tx('Email preview')}
        panel={
          <Suspense>
            <CreditNoteSendMailReceiptPreview />
          </Suspense>
        }
      />
      <Tab
        id="pdf-document"
        title={tx('PDF document')}
        panel={
          <Suspense>
            <CreditNoteSendPdfPreviewConnected />
          </Suspense>
        }
      />
    </SendMailViewPreviewTabs>
  );
}
