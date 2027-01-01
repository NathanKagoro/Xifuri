export const IDEMPOTENT_REQUESTS_TABLE = 'idempotent_requests';

/** Invoices made offline can wait on a device for 13 days (webapp offline/send.ts). */
export const IDEMPOTENCY_RETENTION_HOURS = 14 * 24;
export const IDEMPOTENCY_EXPIRATION_CUTOFF_SQL = `CURRENT_TIMESTAMP(3) - INTERVAL ${IDEMPOTENCY_RETENTION_HOURS} HOUR`;
