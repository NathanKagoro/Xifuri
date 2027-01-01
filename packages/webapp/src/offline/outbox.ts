import { useEffect, useState } from 'react';
import type { CreateSaleInvoiceBody } from '@bigcapital/sdk-ts';

const STORE = 'invoices';

/** An invoice that waits on this device until there is internet. */
export interface OfflineInvoice {
  /** Also the idempotency key, so sending it twice makes one invoice. */
  id: string;
  userId: string;
  organizationId: string;
  values: CreateSaleInvoiceBody;
  total?: string;
  createdAt: number;
  /** Why the server refused it. It waits for the user to fix it. */
  error?: string;
}

const channel =
  'BroadcastChannel' in window ? new BroadcastChannel('offline-outbox') : null;
const listeners = new Set<() => void>();
channel?.addEventListener('message', () =>
  listeners.forEach((listener) => listener()),
);

function notify() {
  listeners.forEach((listener) => listener());
  channel?.postMessage('changed');
}

const open = () =>
  new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open('offline', 1);
    request.onupgradeneeded = () =>
      request.result.createObjectStore(STORE, { keyPath: 'id' });
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });

/** Runs one step, and only returns when it is on the disk. */
async function run<T>(
  mode: IDBTransactionMode,
  work: (store: IDBObjectStore) => IDBRequest<T>,
): Promise<T> {
  const database = await open();
  try {
    return await new Promise<T>((resolve, reject) => {
      const transaction = database.transaction(STORE, mode);
      const request = work(transaction.objectStore(STORE));
      transaction.oncomplete = () => resolve(request.result);
      transaction.onabort = () => reject(transaction.error);
      transaction.onerror = () => reject(transaction.error);
    });
  } finally {
    database.close();
  }
}

export async function saveOfflineInvoice(invoice: OfflineInvoice) {
  await run('readwrite', (store) => store.put(invoice));
  // Asks the browser not to remove it when the disk is full.
  void navigator.storage?.persist?.();
  notify();
}

export async function removeOfflineInvoice(id: string) {
  await run('readwrite', (store) => store.delete(id));
  notify();
}

export const getOfflineInvoice = (id: string) =>
  run<OfflineInvoice | undefined>('readonly', (store) => store.get(id));

/** The invoices of a user on this device, the oldest first. */
export async function getOfflineInvoices(
  userId: string | null,
): Promise<OfflineInvoice[]> {
  const invoices = await run<OfflineInvoice[]>('readonly', (store) =>
    store.getAll(),
  );
  return invoices
    .filter((invoice) => invoice.userId === String(userId))
    .sort((a, b) => a.createdAt - b.createdAt);
}

export function useOfflineInvoices(userId: string | null): OfflineInvoice[] {
  const [invoices, setInvoices] = useState<OfflineInvoice[]>([]);

  useEffect(() => {
    if (!('indexedDB' in window)) return;
    let isMounted = true;
    const refresh = () =>
      getOfflineInvoices(userId).then(
        (found) => isMounted && setInvoices(found),
        () => {},
      );
    void refresh();
    listeners.add(refresh);
    return () => {
      isMounted = false;
      listeners.delete(refresh);
    };
  }, [userId]);

  return invoices;
}
