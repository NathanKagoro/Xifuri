import intl from 'react-intl-universal';
import { getPaymentMethodLabel } from './constants';
import { ProofFileButtons, type ProofFile } from './ProofFileButtons';
import { DetailItem, Money } from '@/components';

interface PaymentProofDetailsProps {
  payment: {
    paymentMethod?: string | null;
    currencyCode?: string;
    withholdingTaxAmount?: number;
    withholdingVatAmount?: number;
    withholdingCertificateNo?: string | null;
    attachments?: unknown[];
  };
  reference?: string | null;
}

/** How a payment was made, its proof and the tax withheld from it. */
export function PaymentProofDetails({
  payment,
  reference,
}: PaymentProofDetailsProps) {
  const files = (payment.attachments ?? []) as ProofFile[];
  const taxAmount = Number(payment.withholdingTaxAmount) || 0;
  const vatAmount = Number(payment.withholdingVatAmount) || 0;

  return (
    <>
      <DetailItem label={intl.get('payment_proof.method')}>
        {getPaymentMethodLabel(payment.paymentMethod) || '-'}
      </DetailItem>
      <DetailItem label={intl.get('payment_proof.reference')}>
        {reference || '-'}
      </DetailItem>
      {files.length > 0 && (
        <DetailItem label={intl.get('payment_proof.proof')}>
          <ProofFileButtons files={files} />
        </DetailItem>
      )}
      {taxAmount > 0 && (
        <DetailItem label={intl.get('withholding.tax_amount')}>
          <Money amount={taxAmount} currency={payment.currencyCode} />
        </DetailItem>
      )}
      {vatAmount > 0 && (
        <DetailItem label={intl.get('withholding.vat_amount')}>
          <Money amount={vatAmount} currency={payment.currencyCode} />
        </DetailItem>
      )}
      {payment.withholdingCertificateNo && (
        <DetailItem label={intl.get('withholding.certificate_no')}>
          {payment.withholdingCertificateNo}
        </DetailItem>
      )}
    </>
  );
}
