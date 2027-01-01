import {
  Button,
  Dialog,
  DialogBody,
  DialogFooter,
  Intent,
} from '@blueprintjs/core';
import React, { useState } from 'react';
import intl from 'react-intl-universal';
import {
  hasHalfLine,
  PayAmountsFields,
  toPayAmounts,
  toPayAmountsValues,
} from './PayAmountsFields';
import { showError } from './utils';
import {
  useDeletePayslip,
  useEditPayslip,
  type Payslip,
} from '@/hooks/query/payroll';

interface PayslipDialogProps {
  runId: number;
  payslip: Payslip;
  onClose: () => void;
}

/** Changes the pay of someone in one month, such as for overtime. */
export function PayslipDialog({ runId, payslip, onClose }: PayslipDialogProps) {
  const edit = useEditPayslip();
  const remove = useDeletePayslip();
  const [pay, setPay] = useState(toPayAmountsValues(payslip));
  const ids = { id: runId, payslipId: payslip.id };

  const run = async (work: () => Promise<unknown>) => {
    try {
      await work();
      onClose();
    } catch (error) {
      showError(error);
    }
  };
  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    if (hasHalfLine(pay)) {
      showError({ data: { errors: [{ type: 'HALF_LINE' }] } });
      return;
    }
    void run(() => edit.mutateAsync({ ...ids, ...toPayAmounts(pay) }));
  };

  return (
    <Dialog
      isOpen
      title={payslip.employee.fullName}
      onClose={onClose}
      style={{ width: 640, maxWidth: '95vw' }}
    >
      <form onSubmit={handleSubmit}>
        <DialogBody>
          <p>{intl.get('payroll.only_this_month')}</p>
          <PayAmountsFields values={pay} onChange={setPay} />
        </DialogBody>
        <DialogFooter
          actions={
            <>
              <Button
                minimal
                intent={Intent.DANGER}
                text={intl.get('payroll.leave_out')}
                loading={remove.isPending}
                onClick={() => void run(() => remove.mutateAsync(ids))}
              />
              <Button
                type="submit"
                intent={Intent.PRIMARY}
                text={intl.get('save')}
                loading={edit.isPending}
              />
            </>
          }
        />
      </form>
    </Dialog>
  );
}
