import {
  Button,
  Dialog,
  DialogBody,
  DialogFooter,
  FormGroup,
  HTMLSelect,
  InputGroup,
  Intent,
} from '@blueprintjs/core';
import moment from 'moment';
import React, { useState } from 'react';
import intl from 'react-intl-universal';
import { formatAmount, showError } from './utils';
import { getPaymentMethodOptions } from '@/containers/PaymentProof/constants';
import { useAccounts, useCurrentOrganizationBaseCurrency } from '@/hooks/query';
import {
  useAddPayrollPayment,
  type PayrollPayment,
} from '@/hooks/query/payroll';

const ACCOUNT_TYPES = ['cash', 'bank', 'credit-card', 'other-current-asset'];

interface PaymentDialogProps {
  runId: number;
  payment: PayrollPayment;
  onClose: () => void;
}

/** Marks an amount of the payroll as paid, with its payment ID. */
export function PaymentDialog({ runId, payment, onClose }: PaymentDialogProps) {
  const { mutateAsync: addPayment, isPending } = useAddPayrollPayment();
  const { data: accounts } = useAccounts();
  const currency = useCurrentOrganizationBaseCurrency();
  const [values, setValues] = useState({
    paymentDate: moment().format('YYYY-MM-DD'),
    paymentAccountId: '',
    paymentMethod: '',
    referenceNo: '',
  });
  const change = (name: keyof typeof values) => ({
    id: `payroll-${name}`,
    value: values[name],
    onChange: (
      event: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>,
    ) => setValues({ ...values, [name]: event.target.value }),
  });

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    try {
      await addPayment({
        ...values,
        id: runId,
        kind: payment.kind,
        paymentAccountId: Number(values.paymentAccountId),
      });
      onClose();
    } catch (error) {
      showError(error);
    }
  };

  return (
    <Dialog
      isOpen
      title={`${intl.get(`payroll.kind.${payment.kind}`)}: ${formatAmount(payment.amount)}`}
      onClose={onClose}
    >
      <form onSubmit={handleSubmit}>
        <DialogBody>
          <FormGroup
            label={intl.get('payroll.paid_on')}
            labelFor="payroll-paymentDate"
          >
            <InputGroup type="date" required {...change('paymentDate')} />
          </FormGroup>
          <FormGroup
            label={intl.get('payroll.paid_from')}
            labelFor="payroll-paymentAccountId"
          >
            <HTMLSelect fill required {...change('paymentAccountId')}>
              <option value="">
                {intl.get('payment_proof.select_method')}
              </option>
              {accounts
                ?.filter(
                  ({ accountType, currencyCode }) =>
                    ACCOUNT_TYPES.includes(String(accountType)) &&
                    currencyCode === currency,
                )
                .map(({ id, name }) => (
                  <option key={id} value={id}>
                    {name}
                  </option>
                ))}
            </HTMLSelect>
          </FormGroup>
          <FormGroup
            label={intl.get('payment_proof.method')}
            labelFor="payroll-paymentMethod"
          >
            <HTMLSelect fill {...change('paymentMethod')}>
              <option value="">
                {intl.get('payment_proof.select_method')}
              </option>
              {getPaymentMethodOptions().map(({ value, text }) => (
                <option key={value} value={value}>
                  {text}
                </option>
              ))}
            </HTMLSelect>
          </FormGroup>
          <FormGroup
            label={intl.get('payment_proof.reference')}
            labelFor="payroll-referenceNo"
          >
            <InputGroup
              placeholder={intl.get('payroll.reference_example')}
              {...change('referenceNo')}
            />
          </FormGroup>
        </DialogBody>
        <DialogFooter
          actions={
            <Button
              type="submit"
              intent={Intent.PRIMARY}
              text={intl.get('payment_proof.mark_as_paid')}
              loading={isPending}
            />
          }
        />
      </form>
    </Dialog>
  );
}
