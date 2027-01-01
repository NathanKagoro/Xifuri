import { Tab } from '@blueprintjs/core';
import { lazy, Suspense } from 'react';
import { SendMailViewPreviewTabs } from '../../Estimates/SendMailViewDrawer/SendMailViewPreviewTabs';
import { tx } from '@/lang/locale';

const InvoiceMailReceiptPreviewConnected = lazy(() =>
  import('./InvoiceMailReceiptPreviewConnected').then((module) => ({
    default: module.InvoiceMailReceiptPreviewConnected,
  })),
);
const InvoiceSendPdfPreviewConnected = lazy(() =>
  import('./InvoiceSendPdfPreviewConnected').then((module) => ({
    default: module.InvoiceSendPdfPreviewConnected,
  })),
);

export function InvoiceSendMailPreview() {
  return (
    <SendMailViewPreviewTabs>
      <Tab
        id={'payment-page'}
        title={tx('Payment page')}
        panel={
          <Suspense>
            <InvoiceMailReceiptPreviewConnected />
          </Suspense>
        }
      />
      <Tab
        id="pdf-document"
        title={tx('PDF document')}
        panel={
          <Suspense>
            <InvoiceSendPdfPreviewConnected />
          </Suspense>
        }
      />
    </SendMailViewPreviewTabs>
  );
}
