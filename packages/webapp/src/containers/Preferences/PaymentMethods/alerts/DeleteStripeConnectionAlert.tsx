import { Intent, Alert } from '@blueprintjs/core';
import * as FF from 'fp-ts/function';
import React from 'react';
import type { WithAlertActionsProps } from '@/containers/Alert/withAlertActions';
import type { WithAlertStoreConnectProps } from '@/containers/Alert/withAlertStoreConnect';
import { AppToaster, FormattedMessage as T } from '@/components';
import { withAlertActions } from '@/containers/Alert/withAlertActions';
import { withAlertStoreConnect } from '@/containers/Alert/withAlertStoreConnect';
import { useDeletePaymentMethod } from '@/hooks/query/payment-services';
import { tx } from '@/lang/locale';

interface DeleteStripeConnectionAlertProps {
  name: string;
}

type DeleteStripeConnectionAlertInnerProps = DeleteStripeConnectionAlertProps &
  WithAlertStoreConnectProps &
  Pick<WithAlertActionsProps, 'closeAlert'> & {
    payload: { paymentMethodId?: number | string };
  };

/**
 * Delete Stripe connection alert.
 */
function DeleteStripeAccountAlert({
  name,

  // #withAlertStoreConnect
  isOpen,
  payload: { paymentMethodId },

  // #withAlertActions
  closeAlert,
}: DeleteStripeConnectionAlertInnerProps) {
  const { isPending, mutateAsync: deletePaymentMethod } =
    useDeletePaymentMethod();

  // Handle cancel open bill alert.
  const handleCancelOpenBill = () => {
    closeAlert(name);
  };
  // Handle confirm bill open.
  const handleConfirmBillOpen = () => {
    deletePaymentMethod({ paymentMethodId: Number(paymentMethodId) })
      .then(() => {
        AppToaster.show({
          message: tx('The Stripe payment account has been deleted.'),
          intent: Intent.SUCCESS,
        });
        closeAlert(name);
      })
      .catch(() => {
        closeAlert(name);
        AppToaster.show({
          message: tx('Something went wrong.'),
          // Preserved latent bug: original code uses SUCCESS for an error toast.
          intent: Intent.SUCCESS,
        });
      });
  };

  return (
    <Alert
      // @ts-expect-error — BlueprintJS types cancelButtonText as string but
      // rendering a FormattedMessage element works at runtime.
      cancelButtonText={<T id={'cancel'} />}
      confirmButtonText={tx('Delete Account')}
      intent={Intent.DANGER}
      isOpen={isOpen}
      onCancel={handleCancelOpenBill}
      onConfirm={handleConfirmBillOpen}
      loading={isPending}
    >
      <p>{tx('Are you sure want to delete your Stripe account connection?')}</p>
    </Alert>
  );
}

export const DeleteStripeConnectionAlert = FF.pipe(
  DeleteStripeAccountAlert,
  withAlertActions,
  withAlertStoreConnect(),
);
