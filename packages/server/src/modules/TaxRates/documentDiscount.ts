import { groupBy, sumBy } from 'lodash';
import { DiscountType } from '@/common/types/Discount';
import type { ItemEntry } from '@/modules/TransactionItemEntry/models/ItemEntry';

interface DocumentDiscount {
  discount?: number | string | null;
  discountType?: DiscountType | string | null;
}

/**
 * The part of each line that the discount of the whole document takes off. The
 * discount is spread over the lines by their price.
 */
export const getDocumentDiscountShare = (
  { discount, discountType }: DocumentDiscount,
  subtotal: number,
): number => {
  const value = Number(discount) || 0;
  if (value <= 0 || subtotal <= 0) return 0;

  const share =
    discountType === DiscountType.Amount ? value / subtotal : value / 100;
  return Math.min(share, 1);
};

export interface DiscountPart {
  amount: number;
  taxRateId?: number;
  taxRate?: number;
}

/**
 * Splits the discount of a document by tax rate, so the VAT report shows the
 * price that the VAT was calculated on. Older documents calculated it before
 * the discount, and keep one amount.
 */
export const splitDiscountByTaxRate = (
  entries: ItemEntry[] | undefined,
  discountAmount: number,
): DiscountPart[] => {
  const lines = entries ?? [];
  const total = sumBy(lines, 'taxableAmount');

  const isSpread = lines.some((entry) => entry.documentDiscountShare > 0);
  if (!isSpread || total <= 0) return [{ amount: discountAmount }];

  return Object.values(
    groupBy(lines, (entry) => entry.taxRateId ?? 'none'),
  ).map((group) => ({
    amount: (discountAmount * sumBy(group, 'taxableAmount')) / total,
    ...(group[0].taxRateId && {
      taxRateId: group[0].taxRateId,
      taxRate: group[0].taxRate,
    }),
  }));
};
