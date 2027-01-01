import React from 'react';
import styled from 'styled-components';
import {
  usePaymentReceiveTotals,
  usePaymentReceivedTotalExceededAmount,
} from './utils';
import {
  T,
  TotalLines,
  TotalLine,
  TotalLineBorderStyle,
  TotalLineTextStyle,
  FormatNumber,
} from '@/components';
import { NS } from '@/constants/classes';
import { tx } from '@/lang/locale';

export function PaymentReceiveFormFootetRight() {
  const { formattedSubtotal, formattedTotal } = usePaymentReceiveTotals();
  const exceededAmount = usePaymentReceivedTotalExceededAmount();

  return (
    <PaymentReceiveTotalLines labelColWidth={'180px'} amountColWidth={'180px'}>
      <TotalLine
        title={<T id={'payment_receive_form.label.subtotal'} />}
        value={formattedSubtotal}
        borderStyle={TotalLineBorderStyle.None}
      />
      <TotalLine
        title={<T id={'payment_receive_form.label.total'} />}
        value={formattedTotal}
        textStyle={TotalLineTextStyle.Bold}
      />
      <TotalLine
        title={tx('Exceeded Amount')}
        value={<FormatNumber value={exceededAmount} noZero={false} />}
        textStyle={TotalLineTextStyle.Regular}
      />
    </PaymentReceiveTotalLines>
  );
}

const PaymentReceiveTotalLines = styled(TotalLines)`
  --x-color-text: #555;

  .${NS}-dark & {
    --x-color-text: var(--color-light-gray4);
  }
  width: 100%;
  color: var(--x-color-text);
`;
