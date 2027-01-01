import styled from 'styled-components';
import { useVendorCreditDetailDrawerContext } from './VendorCreditDetailDrawerProvider';
import {
  T,
  TotalLines,
  TotalLine,
  TotalLineBorderStyle,
  TotalLineTextStyle,
} from '@/components';
import { tx } from '@/lang/locale';

/**
 * Vendor Credit detail panel footer.
 */
export function VendorCreditDetailDrawerFooter() {
  const { vendorCredit } = useVendorCreditDetailDrawerContext();

  if (!vendorCredit) {
    return null;
  }
  return (
    <VendorCreditFooterRoot>
      <VendorCreditTotalLines labelColWidth={'180px'} amountColWidth={'180px'}>
        <TotalLine
          title={<T id={'vendor_credit.drawer.label_subtotal'} />}
          value={vendorCredit.formattedSubtotal}
          borderStyle={TotalLineBorderStyle.SingleDark}
        />
        {vendorCredit?.discountAmountFormatted && (
          <TotalLine
            title={
              vendorCredit.discountPercentageFormatted
                ? `${tx('Discount')} [${vendorCredit.discountPercentageFormatted}]`
                : tx('Discount')
            }
            value={vendorCredit.discountAmountFormatted}
            textStyle={TotalLineTextStyle.Regular}
          />
        )}
        {vendorCredit?.adjustmentFormatted && (
          <TotalLine
            title={tx('Adjustment')}
            value={vendorCredit.adjustmentFormatted}
            textStyle={TotalLineTextStyle.Regular}
          />
        )}
        <TotalLine
          title={<T id={'vendor_credit.drawer.label_total'} />}
          value={vendorCredit.totalFormatted}
          borderStyle={TotalLineBorderStyle.DoubleDark}
          textStyle={TotalLineTextStyle.Bold}
        />
      </VendorCreditTotalLines>
    </VendorCreditFooterRoot>
  );
}

export const VendorCreditFooterRoot = styled.div``;

export const VendorCreditTotalLines = styled(TotalLines)`
  margin-left: auto;
`;
