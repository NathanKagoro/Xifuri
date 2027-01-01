import {
  Alert,
  Button,
  Classes,
  Intent,
  Popover,
  Position,
} from '@blueprintjs/core';
import React, { useState } from 'react';
import intl from 'react-intl-universal';
import { useHistory } from 'react-router-dom';
import { useIsOnline } from './connection';
import styles from './OfflineStatus.module.scss';
import {
  removeOfflineInvoice,
  useOfflineInvoices,
  type OfflineInvoice,
} from './outbox';
import { useCustomers } from '@/hooks/query';
import { useAuthOrganizationId, useAuthUserId } from '@/hooks/state';

/** Shows in the top bar that there is no internet, and what still waits. */
export function OfflineStatus() {
  const isOnline = useIsOnline();
  const organizationId = useAuthOrganizationId();
  const invoices = useOfflineInvoices(useAuthUserId()).filter(
    (invoice) => invoice.organizationId === organizationId,
  );
  const hasError = invoices.some(({ error }) => error);

  if (isOnline && invoices.length === 0) return null;
  return (
    <Popover
      position={Position.BOTTOM}
      content={<OfflineList invoices={invoices} isOnline={isOnline} />}
    >
      <Button
        className={Classes.MINIMAL}
        icon={isOnline ? 'cloud-upload' : 'offline'}
        intent={hasError ? Intent.DANGER : Intent.WARNING}
        text={
          invoices.length > 0
            ? intl.get('offline.to_send', { count: invoices.length })
            : intl.get('offline.offline')
        }
        data-testId="offline-status"
      />
    </Popover>
  );
}

interface OfflineListProps {
  invoices: OfflineInvoice[];
  isOnline: boolean;
}

function OfflineList({ invoices, isOnline }: OfflineListProps) {
  const history = useHistory();
  const [removing, setRemoving] = useState<string | null>(null);
  const { data: customers } = useCustomers({ page_size: 10000 });

  const getCustomer = ({ values }: OfflineInvoice) =>
    customers?.data?.find(({ id }) => id === Number(values.customerId))
      ?.displayName ?? intl.get('offline.invoice');

  const getHelp = () => {
    if (!isOnline) return 'offline.help';
    return invoices.some(({ error }) => error)
      ? 'offline.help_refused'
      : 'offline.help_online';
  };

  return (
    <div className={styles.list}>
      <p>{intl.get(getHelp())}</p>
      {invoices.map((invoice) => (
        <div key={invoice.id} className={styles.invoice}>
          <div>
            <strong>{getCustomer(invoice)}</strong> {invoice.total}
            {invoice.error && (
              <div>
                {invoice.error === 'TOO_OLD'
                  ? intl.get('offline.too_old')
                  : intl.get('offline.refused', { reason: invoice.error })}
              </div>
            )}
          </div>
          <div className={styles.actions}>
            {invoice.error && (
              <Button
                small
                text={intl.get('offline.open')}
                className={Classes.POPOVER_DISMISS}
                onClick={() =>
                  history.push('/invoices/new', { offlineId: invoice.id })
                }
              />
            )}
            <Button
              small
              minimal
              icon="trash"
              intent={Intent.DANGER}
              aria-label={intl.get('offline.delete')}
              onClick={() => setRemoving(invoice.id)}
            />
          </div>
        </div>
      ))}
      <Alert
        isOpen={!!removing}
        intent={Intent.DANGER}
        confirmButtonText={intl.get('offline.delete')}
        cancelButtonText={intl.get('cancel')}
        onCancel={() => setRemoving(null)}
        onConfirm={() => {
          void removeOfflineInvoice(removing as string);
          setRemoving(null);
        }}
      >
        {intl.get('offline.delete_confirm')}
      </Alert>
    </div>
  );
}
