/**
 * Formats a nine digit Tanzanian TIN as 123-456-789. Other values, such as
 * foreign tax numbers, are only trimmed.
 */
export const formatTaxNumber = (value?: string | null): string | null => {
  const trimmed = (value ?? '').trim();
  const digits = trimmed.replace(/[\s-]/g, '');

  if (/^\d{9}$/.test(digits)) {
    return digits.replace(/(\d{3})(\d{3})(\d{3})/, '$1-$2-$3');
  }
  return trimmed || null;
};

/** Formats a VAT registration number in upper case. */
export const formatVatNumber = (value?: string | null): string | null =>
  (value ?? '').trim().toUpperCase() || null;
