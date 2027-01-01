import { ILedgerEntry } from '@/modules/Ledger/types/Ledger.types';

export interface WithheldPayment {
  amount: number;
  withholdingTaxAmount?: number;
  withholdingVatAmount?: number;
}

export interface WithheldAccounts {
  /** The cash or bank account of the payment. */
  paymentAccountId: number;
  withholdingTaxAccountId: number;
  withholdingVatAccountId: number;
}

const round = (amount: number) => Math.round(amount * 1000) / 1000;

export const getWithheldTotal = (payment: WithheldPayment): number =>
  round(
    (payment.withholdingTaxAmount || 0) + (payment.withholdingVatAmount || 0),
  );

/**
 * A payment settles the whole invoice, but the tax that was withheld never
 * reaches the bank. Moves the withheld part of each bank entry to the
 * withholding accounts, so the bank account holds only the real money.
 */
export const splitWithheldEntries = (
  entries: ILedgerEntry[],
  payment: WithheldPayment,
  accounts: WithheldAccounts,
): ILedgerEntry[] => {
  if (getWithheldTotal(payment) <= 0 || !(payment.amount > 0)) {
    return entries;
  }
  const taxRatio = (payment.withholdingTaxAmount || 0) / payment.amount;
  const vatRatio = (payment.withholdingVatAmount || 0) / payment.amount;

  return entries.flatMap((entry) => {
    if (entry.accountId !== accounts.paymentAccountId) return [entry];

    const part = (ratio: number) => ({
      debit: round(entry.debit * ratio),
      credit: round(entry.credit * ratio),
    });
    const tax = part(taxRatio);
    const vat = part(vatRatio);

    return [
      {
        ...entry,
        debit: round(entry.debit - tax.debit - vat.debit),
        credit: round(entry.credit - tax.credit - vat.credit),
      },
      { ...entry, ...tax, accountId: accounts.withholdingTaxAccountId },
      { ...entry, ...vat, accountId: accounts.withholdingVatAccountId },
    ].filter((line) => line.debit !== 0 || line.credit !== 0);
  });
};
