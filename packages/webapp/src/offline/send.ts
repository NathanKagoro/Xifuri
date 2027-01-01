import { createSaleInvoice, type ApiFetcher } from '@bigcapital/sdk-ts';
import {
  removeOfflineInvoice,
  saveOfflineInvoice,
  type OfflineInvoice,
} from './outbox';
import type { CreateSaleInvoiceBody } from '@bigcapital/sdk-ts';

const ANSWER_TIMEOUT = 30000;

/** The server remembers the keys for 14 days (IDEMPOTENCY_RETENTION_HOURS). */
const MAX_AGE = 13 * 24 * 60 * 60 * 1000;

/** No answer came, so it is not known whether the server has the invoice. */
export class NoAnswerError extends Error {}

interface ServerError {
  status?: number;
  data?: { message?: string; errors?: { type?: string; message?: string }[] };
}

/** Sends an invoice. Fails with NoAnswerError when there is no internet. */
export async function sendInvoice(
  fetcher: ApiFetcher,
  values: CreateSaleInvoiceBody,
  key: string,
): Promise<void> {
  let timer: number | undefined;
  try {
    await Promise.race([
      createSaleInvoice(fetcher, values, key),
      new Promise((_, reject) => {
        timer = window.setTimeout(
          () => reject(new NoAnswerError()),
          ANSWER_TIMEOUT,
        );
      }),
    ]);
  } catch (error) {
    // The browser gives a TypeError when the connection fails.
    throw error instanceof TypeError ? new NoAnswerError() : error;
  } finally {
    window.clearTimeout(timer);
  }
}

const getReason = ({ data }: ServerError) => {
  const [error] = data?.errors ?? [];
  return String(error?.message ?? error?.type ?? data?.message ?? '');
};

/**
 * Sends the invoices that wait. Stops when the internet is gone again. Gives
 * the number that arrived.
 */
export async function sendOfflineInvoices(
  fetcher: ApiFetcher,
  invoices: OfflineInvoice[],
): Promise<number> {
  let sent = 0;

  for (const invoice of invoices) {
    if (invoice.error) continue;

    if (Date.now() - invoice.createdAt > MAX_AGE) {
      await saveOfflineInvoice({ ...invoice, error: 'TOO_OLD' });
      continue;
    }
    try {
      await sendInvoice(fetcher, invoice.values, invoice.id);
      await removeOfflineInvoice(invoice.id);
      sent++;
    } catch (error) {
      const status = (error as ServerError).status;

      // Signed out, or still no internet. All of them wait.
      if (!status || status === 401) break;

      // The server is busy or broken. This one waits.
      if (status >= 500 || status === 429) continue;

      await saveOfflineInvoice({
        ...invoice,
        error: getReason(error as ServerError) || `HTTP ${status}`,
      });
    }
  }
  return sent;
}
