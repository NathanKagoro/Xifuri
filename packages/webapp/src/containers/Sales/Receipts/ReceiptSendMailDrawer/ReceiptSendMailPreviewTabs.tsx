import { Tab } from '@blueprintjs/core';
import { lazy, Suspense } from 'react';
import { SendMailViewPreviewTabs } from '../../Estimates/SendMailViewDrawer/SendMailViewPreviewTabs';
import { tx } from '@/lang/locale';

const ReceiptSendMailPreview = lazy(() =>
  import('./ReceiptSendMailPreview').then((module) => ({
    default: module.ReceiptSendMailPreview,
  })),
);
const ReceiptSendMailPdfPreview = lazy(() =>
  import('./ReceiptSendMailPdfPreview').then((module) => ({
    default: module.ReceiptSendMailPdfPreview,
  })),
);

export function ReceiptSendMailPreviewTabs() {
  return (
    <SendMailViewPreviewTabs>
      <Tab
        id={'payment-page'}
        title={tx('Payment page')}
        panel={
          <Suspense>
            <ReceiptSendMailPreview />
          </Suspense>
        }
      />
      <Tab
        id="pdf-document"
        title={tx('PDF document')}
        panel={
          <Suspense>
            <ReceiptSendMailPdfPreview />
          </Suspense>
        }
      />
    </SendMailViewPreviewTabs>
  );
}
