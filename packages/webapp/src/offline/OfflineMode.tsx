import { Intent } from '@blueprintjs/core';
import { useQueryClient } from '@tanstack/react-query';
import React, { useEffect, useRef, useState } from 'react';
import intl from 'react-intl-universal';
import { MemoryRouter } from 'react-router-dom';
import {
  canWorkOffline,
  isWarm,
  setWarm,
  startOfflineMode,
  stopOfflineMode,
  useIsOnline,
} from './connection';
import { getOfflineInvoices, useOfflineInvoices } from './outbox';
import { sendOfflineInvoices } from './send';
import { AppToaster } from '@/components/AppToaster';
import {
  InvoiceFormProvider,
  useInvoiceFormContext,
} from '@/containers/Sales/Invoices/InvoiceForm/InvoiceFormProvider';
import {
  withInvoices,
  type WithInvoicesProps,
} from '@/containers/Sales/Invoices/InvoicesLanding/withInvoices';
import {
  useDashboardMeta,
  useInvoices,
  useResourceMeta,
  useResourceViews,
} from '@/hooks/query';
import { useAuthOrganizationId, useAuthUserId } from '@/hooks/state';
import { useApiFetcher } from '@/hooks/useRequest';
import { transformTableStateToQuery } from '@/utils';

const RETRY_TIME = 60 * 1000;
const WARM_DELAY = 5000;

/** Keeps the app useful without internet. Shows nothing by itself. */
export function OfflineMode() {
  const { data: meta } = useDashboardMeta();
  const [isStarted, setIsStarted] = useState(false);
  const isOffice = (meta as { isOfficeInstall?: boolean })?.isOfficeInstall;

  useEffect(() => {
    if (!meta || !canWorkOffline()) return;

    // An office computer has the server itself.
    if (isOffice) {
      void stopOfflineMode();
      return;
    }
    let isMounted = true;
    startOfflineMode().then(
      () => isMounted && setIsStarted(true),
      // Without the worker the app works as before.
      (error) => console.warn('Offline mode did not start:', error),
    );
    return () => {
      isMounted = false;
    };
  }, [meta, isOffice]);

  return (
    <>
      <OfflineSender />
      {isStarted && <OfflineSaver />}
    </>
  );
}

/** Loads what invoices need, before the internet goes. */
function OfflineSaver() {
  const owner = `${useAuthUserId()}:${useAuthOrganizationId()}`;
  const queryClient = useQueryClient();
  const isOnline = useIsOnline();
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (!isOnline || isWarm(owner)) return;

    const timer = window.setTimeout(async () => {
      // What the page loaded before the worker was there.
      await queryClient.refetchQueries({ type: 'active' });
      setIsSaving(true);
    }, WARM_DELAY);
    return () => window.clearTimeout(timer);
  }, [isOnline, owner, queryClient]);

  if (!isSaving) return null;
  return (
    <MemoryRouter>
      <InvoiceFormProvider>
        <WhenLoaded
          onLoaded={() => {
            setWarm(owner);
            setIsSaving(false);
          }}
        />
      </InvoiceFormProvider>
    </MemoryRouter>
  );
}

interface WhenLoadedProps
  extends Pick<WithInvoicesProps, 'invoicesTableState'> {
  onLoaded: () => void;
}

/** Loads the list of invoices too, which opens after one is saved. */
function WhenLoadedInner({ invoicesTableState, onLoaded }: WhenLoadedProps) {
  const form = useInvoiceFormContext();
  const invoices = useInvoices(transformTableStateToQuery(invoicesTableState));
  const views = useResourceViews('sale_invoices');
  const meta = useResourceMeta('sale_invoices');

  const isLoading =
    form.isBootLoading ||
    form.isFeatureLoading ||
    form.isTaxRatesLoading ||
    form.isPaymentServicesLoading ||
    invoices.isLoading ||
    views.isLoading ||
    meta.isLoading;

  useEffect(() => {
    if (!isLoading) onLoaded();
  });
  return null;
}

const WhenLoaded = withInvoices(({ invoicesTableState }) => ({
  invoicesTableState,
}))(WhenLoadedInner);

/** Sends the invoices of this workspace when there is internet. */
function OfflineSender() {
  const userId = useAuthUserId();
  const organizationId = useAuthOrganizationId();
  const queryClient = useQueryClient();
  const isOnline = useIsOnline();
  const fetcher = useApiFetcher({ reportErrors: false });
  const fetcherRef = useRef(fetcher);
  fetcherRef.current = fetcher;

  const waiting = useOfflineInvoices(userId).filter(
    (invoice) => invoice.organizationId === organizationId && !invoice.error,
  ).length;

  useEffect(() => {
    if (waiting === 0) return;

    const send = async () => {
      // Read again, since another tab may have sent them.
      const invoices = (await getOfflineInvoices(userId)).filter(
        (invoice) => invoice.organizationId === organizationId,
      );
      const sent = await sendOfflineInvoices(fetcherRef.current, invoices);
      if (sent === 0) return;

      AppToaster.show({
        intent: Intent.SUCCESS,
        message: intl.get('offline.sent', { count: sent }),
      });
      await queryClient.invalidateQueries();
    };
    // One tab at a time.
    const sendAlone = () =>
      navigator.locks
        ? navigator.locks.request(
            'offline-send',
            { ifAvailable: true },
            (lock) => (lock ? send() : undefined),
          )
        : send();

    if (isOnline) void sendAlone();
    const timer = window.setInterval(() => void sendAlone(), RETRY_TIME);
    return () => window.clearInterval(timer);
  }, [waiting, isOnline, userId, organizationId, queryClient]);

  return null;
}
