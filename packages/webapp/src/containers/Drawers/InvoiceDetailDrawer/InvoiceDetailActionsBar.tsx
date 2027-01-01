import {
  Button,
  NavbarGroup,
  Classes,
  Dialog,
  DialogBody,
  NavbarDivider,
  Intent,
  Tooltip,
  Position,
} from '@blueprintjs/core';
import * as FF from 'fp-ts/function';
import React from 'react';
import intl from 'react-intl-universal';
import { useHistory } from 'react-router-dom';
import { useInvoiceDetailDrawerContext } from './InvoiceDetailDrawerProvider';
import { BadDebtMenuItem } from './utils';
import {
  If,
  Can,
  Icon,
  DrawerActionsBar,
  FormattedMessage as T,
} from '@/components';
import {
  SaleInvoiceAction,
  PaymentReceiveAction,
  AbilitySubject,
} from '@/constants/abilityOption';
import { DialogsName } from '@/constants/dialogs';
import { DRAWERS } from '@/constants/drawers';
import { usePaymentOptions } from '@/hooks/query/tanzania-payments';
import {
  withAlertActions,
  WithAlertActionsProps,
} from '@/containers/Alert/withAlertActions';
import {
  withDialogActions,
  WithDialogActionsProps,
} from '@/containers/Dialog/withDialogActions';
import {
  withDrawerActions,
  WithDrawerActionsProps,
} from '@/containers/Drawer/withDrawerActions';
import { InvoiceWhatsAppButton } from './InvoiceWhatsAppButton';
import { MobilePaymentForm } from '@/containers/MobilePayments/MobilePaymentForm';
import { ArrowBottomLeft } from '@/icons/ArrowBottomLeft';
import { tx } from '@/lang/locale';

interface InvoiceDetailActionsBarInnerProps
  extends WithDialogActionsProps,
    WithAlertActionsProps,
    WithDrawerActionsProps {}

/**
 * Invoice details action bar.
 */
function InvoiceDetailActionsBarInner({
  // #withDialogActions
  openDialog,

  // #withAlertActions
  openAlert,

  // #withDrawerActions
  openDrawer,
  closeDrawer,
}: InvoiceDetailActionsBarInnerProps) {
  const history = useHistory();
  const [isPaymentOpen, setIsPaymentOpen] = React.useState(false);

  // Invoice detail drawer context.
  const { invoiceId, invoice } = useInvoiceDetailDrawerContext();
  const isPayable =
    invoice?.currencyCode === 'TZS' &&
    !!invoice.isDelivered &&
    !invoice.isFullyPaid;

  // Online payments stay out of sight until a provider is set up.
  const { data: paymentOptions } = usePaymentOptions(
    { invoiceId: Number(invoiceId) },
    { enabled: isPayable },
  );
  const canRequestPayment = isPayable && !!paymentOptions?.length;

  if (!invoice) {
    return null;
  }

  // Handle edit sale invoice.
  const handleEditInvoice = () => {
    history.push(`/invoices/${invoiceId}/edit`);
    closeDrawer(DRAWERS.INVOICE_DETAILS);
  };

  // Hanlde deliver sale invoice.
  const handleDeliverInvoice = () => {
    openAlert('invoice-deliver', { invoiceId });
  };

  // Handle convert to invoice.
  const handleConvertToCreitNote = () => {
    history.push(`/credit-notes/new?from_invoice_id=${invoiceId}`, {
      invoiceId: invoiceId,
    });
    closeDrawer(DRAWERS.INVOICE_DETAILS);
  };

  // Handle delete sale invoice.
  const handleDeleteInvoice = () => {
    openAlert('invoice-delete', { invoiceId });
  };

  // Handle print invoices.
  const handlePrintInvoice = () => {
    openDialog('invoice-pdf-preview', { invoiceId });
  };

  // Handle quick payment invoice.
  const handleQuickPaymentInvoice = () => {
    openDialog('quick-payment-receive', { invoiceId });
  };

  // Handle write-off invoice.
  const handleBadDebtInvoice = () => {
    openDialog('write-off-bad-debt', { invoiceId });
  };
  // Handle notify via SMS.
  const handleNotifyViaSMS = () => {
    openDialog('notify-invoice-via-sms', { invoiceId });
  };

  // Handle cancele write-off invoice.
  const handleCancelBadDebtInvoice = () => {
    openAlert('cancel-bad-debt', { invoiceId });
  };

  // handle send mail button click.
  const handleMailInvoice = () => {
    openDrawer(DRAWERS.INVOICE_SEND_MAIL, { invoiceId });
  };

  const handleShareButtonClick = () => {
    openDialog(DialogsName.SharePaymentLink, {
      transactionId: invoiceId,
      transactionType: 'SaleInvoice',
    });
  };

  return (
    <DrawerActionsBar>
      <NavbarGroup>
        <Can I={SaleInvoiceAction.Edit} a={AbilitySubject.Invoice}>
          <Button
            className={Classes.MINIMAL}
            icon={<Icon icon="pen-18" />}
            text={<T id={'edit_invoice'} />}
            onClick={handleEditInvoice}
          />
          <NavbarDivider />
        </Can>
        <Can I={PaymentReceiveAction.Create} a={AbilitySubject.PaymentReceive}>
          <If condition={invoice.isDelivered && !invoice.isFullyPaid}>
            <Button
              className={Classes.MINIMAL}
              icon={<ArrowBottomLeft size={16} />}
              text={<T id={'add_payment'} />}
              onClick={handleQuickPaymentInvoice}
            />
            <NavbarDivider />
          </If>
        </Can>
        <Can I={SaleInvoiceAction.Edit} a={AbilitySubject.Invoice}>
          <Button
            text={tx('Send Mail')}
            icon={<Icon icon="envelope" />}
            onClick={handleMailInvoice}
            className={Classes.MINIMAL}
          />
          <InvoiceWhatsAppButton />
        </Can>
        <Can I={SaleInvoiceAction.View} a={AbilitySubject.Invoice}>
          <Button
            className={Classes.MINIMAL}
            icon={<Icon icon="print-16" />}
            text={<T id={'print'} />}
            onClick={handlePrintInvoice}
          />
          <NavbarDivider />
        </Can>
        <Can I={SaleInvoiceAction.Delete} a={AbilitySubject.Invoice}>
          <Button
            className={Classes.MINIMAL}
            icon={<Icon icon={'trash-16'} iconSize={16} />}
            text={<T id={'delete'} />}
            intent={Intent.DANGER}
            onClick={handleDeleteInvoice}
          />
        </Can>
        <NavbarDivider />
        <Tooltip content={tx('Share')} position={Position.BOTTOM} minimal>
          <Button
            className={Classes.MINIMAL}
            icon={<Icon icon={'share'} iconSize={16} />}
            onClick={handleShareButtonClick}
          />
        </Tooltip>

        <Can I={SaleInvoiceAction.Writeoff} a={AbilitySubject.Invoice}>
          <NavbarDivider />
          <BadDebtMenuItem
            payload={{
              onBadDebt: handleBadDebtInvoice,
              onCancelBadDebt: handleCancelBadDebtInvoice,
              onNotifyViaSMS: handleNotifyViaSMS,
              onConvert: handleConvertToCreitNote,
              onDeliver: handleDeliverInvoice,
              ...(canRequestPayment && {
                onRequestPayment: () => setIsPaymentOpen(true),
              }),
            }}
          />
        </Can>
      </NavbarGroup>
      <Dialog
        isOpen={isPaymentOpen}
        title={intl.get('tz_payments.request_payment')}
        onClose={() => setIsPaymentOpen(false)}
      >
        <DialogBody>
          <MobilePaymentForm
            source={{ invoiceId: invoice.id }}
            dueAmount={invoice.dueAmount}
            defaultPhone={
              invoice.customer?.personalPhone ||
              invoice.customer?.workPhone ||
              ''
            }
            emptyState={intl.get('tz_payments.not_set_up')}
          />
        </DialogBody>
      </Dialog>
    </DrawerActionsBar>
  );
}

export const InvoiceDetailActionsBar = FF.pipe(
  InvoiceDetailActionsBarInner,
  withAlertActions,
  withDrawerActions,
  withDialogActions,
);
