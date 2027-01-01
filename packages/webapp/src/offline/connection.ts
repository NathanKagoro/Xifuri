import { useSyncExternalStore } from 'react';

const WARMED_KEY = 'offline:warmed';
const DATA_CACHE = 'offline-data';
const PATH = '/offline-worker.js';

let isOnline = navigator.onLine;
const listeners = new Set<() => void>();

/** Notes whether the server answers, which the browser can be wrong about. */
export function setOnline(value: boolean) {
  if (value === isOnline) return;
  isOnline = value;
  listeners.forEach((listener) => listener());
}

window.addEventListener('online', () => setOnline(true));
window.addEventListener('offline', () => setOnline(false));
navigator.serviceWorker?.addEventListener('message', ({ data }) => {
  if (data?.type === 'offline-mode') setOnline(data.isOnline);
});

export const useIsOnline = () =>
  useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => isOnline,
  );

/** Browsers only allow it on https, and on the computer itself. */
export const canWorkOffline = () =>
  import.meta.env.PROD &&
  window.isSecureContext &&
  'serviceWorker' in navigator &&
  'indexedDB' in window;

/** Starts the worker, and waits until it looks after this page. */
export async function startOfflineMode(): Promise<void> {
  await navigator.serviceWorker.register(PATH);
  if (navigator.serviceWorker.controller) return;

  await new Promise<void>((resolve) =>
    navigator.serviceWorker.addEventListener(
      'controllerchange',
      () => resolve(),
      { once: true },
    ),
  );
}

export async function stopOfflineMode(): Promise<void> {
  const registrations = await navigator.serviceWorker?.getRegistrations();
  await Promise.all((registrations ?? []).map((item) => item.unregister()));
  await clearOfflineData();
}

/** Removes what was saved to read. Invoices that were not sent stay. */
export async function clearOfflineData(): Promise<void> {
  localStorage.removeItem(WARMED_KEY);
  const worker = navigator.serviceWorker?.controller;
  if (!worker) {
    await window.caches?.delete(DATA_CACHE);
    return;
  }
  // The worker also stops saving what still arrives for this page.
  await new Promise<void>((resolve) => {
    const { port1, port2 } = new MessageChannel();
    port1.onmessage = () => resolve();
    worker.postMessage({ type: 'offline-clear' }, [port2]);
    window.setTimeout(resolve, 3000);
  });
}

/** Whether the lists of the invoice form were saved in the last hours. */
export const isWarm = (owner: string) => {
  const [savedOwner, time] = (localStorage.getItem(WARMED_KEY) ?? '').split(
    '|',
  );
  return savedOwner === owner && Date.now() - Number(time) < 4 * 3600 * 1000;
};

export const setWarm = (owner: string) =>
  localStorage.setItem(WARMED_KEY, `${owner}|${Date.now()}`);
