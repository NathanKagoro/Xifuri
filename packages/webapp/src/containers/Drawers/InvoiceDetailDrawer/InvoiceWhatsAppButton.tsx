import moment from 'moment';
import intl from 'react-intl-universal';
import { useInvoiceDetailDrawerContext } from './InvoiceDetailDrawerProvider';
import { isPublicHost } from '@/containers/WhatsApp/utils';
import { WhatsAppButton } from '@/containers/WhatsApp/WhatsAppButton';
import { useCurrentOrganization } from '@/hooks/query';
import { useCreatePaymentLink } from '@/hooks/query/payment-link';

/** Opens WhatsApp with a message about the invoice. */
export function InvoiceWhatsAppButton() {
  const { invoiceId, invoice } = useInvoiceDetailDrawerContext();
  const { data: organization } = useCurrentOrganization();
  const { mutateAsync: createPaymentLink } = useCreatePaymentLink();

  if (!invoice) return null;

  const createLink = async () => {
    const { link } = await createPaymentLink({
      transactionId: Number(invoiceId),
      transactionType: 'SaleInvoice',
      publicity: 'public',
      expiryDate: moment().add(90, 'days').format('YYYY-MM-DD'),
    });
    return link;
  };

  return (
    <WhatsAppButton
      phone={invoice.customer?.personalPhone || invoice.customer?.workPhone}
      message={intl.get('whatsapp.invoice_message', {
        customer: invoice.customer?.displayName,
        number: invoice.invoiceNo,
        company: organization?.metadata?.name,
        amount: invoice.dueAmountFormatted,
        date: invoice.dueDateFormatted,
      })}
      // Customers can't open links to an office computer.
      createLink={
        isPublicHost(window.location.hostname) ? createLink : undefined
      }
    />
  );
}
