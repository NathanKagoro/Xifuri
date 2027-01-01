import {
  Alert,
  Button,
  Dialog,
  DialogBody,
  DialogFooter,
  FormGroup,
  HTMLSelect,
  InputGroup,
  Intent,
  Switch,
} from '@blueprintjs/core';
import moment from 'moment';
import React, { useState } from 'react';
import intl from 'react-intl-universal';
import {
  hasHalfLine,
  PayAmountsFields,
  toPayAmounts,
  toPayAmountsValues,
} from './PayAmountsFields';
import styles from './Payroll.module.scss';
import { showError, showSuccess } from './utils';
import {
  TAX_TYPES,
  useCreateEmployee,
  useDeleteEmployee,
  useEditEmployee,
  type Employee,
} from '@/hooks/query/payroll';

const TEXT_FIELDS = [
  ['fullName', 'text'],
  ['employeeNo', 'text'],
  ['jobTitle', 'text'],
  ['taxNumber', 'text'],
  ['nssfNumber', 'text'],
  ['phone', 'tel'],
  ['email', 'email'],
  ['bankName', 'text'],
  ['bankAccount', 'text'],
  ['startDate', 'date'],
  ['endDate', 'date'],
] as const;

type TextField = (typeof TEXT_FIELDS)[number][0];

const REQUIRED: TextField[] = ['fullName', 'startDate'];

const toLabel = (field: string) =>
  intl.get(
    `payroll.${field.replace(/[A-Z]/g, (letter) => `_${letter.toLowerCase()}`)}`,
  );

interface EmployeeDialogProps {
  /** None for a new one. */
  employee?: Employee;
  onClose: () => void;
}

export function EmployeeDialog({ employee, onClose }: EmployeeDialogProps) {
  const create = useCreateEmployee();
  const edit = useEditEmployee();
  const remove = useDeleteEmployee();
  const [isRemoving, setIsRemoving] = useState(false);
  const [pay, setPay] = useState(toPayAmountsValues(employee));
  const [taxType, setTaxType] = useState(employee?.taxType ?? 'resident');
  const [paysNssf, setPaysNssf] = useState(employee?.paysNssf ?? true);
  const [hasStudentLoan, setHasStudentLoan] = useState(
    employee?.hasStudentLoan ?? false,
  );
  const [texts, setTexts] = useState(
    () =>
      Object.fromEntries(
        TEXT_FIELDS.map(([field]) => [field, employee?.[field] ?? '']),
      ) as Record<TextField, string>,
  );

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (hasHalfLine(pay)) {
      showError({ data: { errors: [{ type: 'HALF_LINE' }] } });
      return;
    }
    const values = {
      ...texts,
      ...toPayAmounts(pay),
      startDate: texts.startDate || moment().format('YYYY-MM-DD'),
      taxType,
      paysNssf,
      hasStudentLoan,
    };
    try {
      if (employee) await edit.mutateAsync({ ...values, id: employee.id });
      else await create.mutateAsync(values);
      showSuccess('payroll.employee_saved');
      onClose();
    } catch (error) {
      showError(error);
    }
  };

  const handleRemove = async () => {
    setIsRemoving(false);
    try {
      await remove.mutateAsync({ id: (employee as Employee).id });
      onClose();
    } catch (error) {
      showError(error);
    }
  };

  return (
    <Dialog
      isOpen
      title={intl.get(
        employee ? 'payroll.edit_employee' : 'payroll.new_employee',
      )}
      onClose={onClose}
      style={{ width: 720, maxWidth: '95vw' }}
    >
      <form onSubmit={handleSubmit}>
        <DialogBody>
          <div className={styles.fields}>
            {TEXT_FIELDS.map(([field, type]) => (
              <FormGroup
                key={field}
                label={toLabel(field)}
                labelFor={`employee-${field}`}
              >
                <InputGroup
                  id={`employee-${field}`}
                  type={type}
                  required={REQUIRED.includes(field)}
                  value={texts[field]}
                  onChange={(event) =>
                    setTexts({ ...texts, [field]: event.target.value })
                  }
                />
              </FormGroup>
            ))}
            <FormGroup
              label={intl.get('payroll.tax_type')}
              labelFor="employee-tax-type"
            >
              <HTMLSelect
                fill
                id="employee-tax-type"
                value={taxType}
                onChange={(event) =>
                  setTaxType(event.target.value as typeof taxType)
                }
              >
                {TAX_TYPES.map((type) => (
                  <option key={type} value={type}>
                    {intl.get(`payroll.tax_type.${type}`)}
                  </option>
                ))}
              </HTMLSelect>
            </FormGroup>
          </div>
          <Switch
            label={intl.get('payroll.pays_nssf')}
            checked={paysNssf}
            onChange={() => setPaysNssf(!paysNssf)}
          />
          <Switch
            label={intl.get('payroll.has_student_loan')}
            checked={hasStudentLoan}
            onChange={() => setHasStudentLoan(!hasStudentLoan)}
          />
          <PayAmountsFields values={pay} onChange={setPay} />
        </DialogBody>
        <DialogFooter
          actions={
            <>
              {employee && (
                <Button
                  intent={Intent.DANGER}
                  minimal
                  text={intl.get('payroll.remove')}
                  onClick={() => setIsRemoving(true)}
                />
              )}
              <Button
                type="submit"
                intent={Intent.PRIMARY}
                loading={create.isPending || edit.isPending}
                text={intl.get('save')}
              />
            </>
          }
        />
      </form>
      <Alert
        isOpen={isRemoving}
        intent={Intent.DANGER}
        confirmButtonText={intl.get('payroll.remove')}
        cancelButtonText={intl.get('cancel')}
        onCancel={() => setIsRemoving(false)}
        onConfirm={handleRemove}
      >
        {intl.get('payroll.remove_employee_confirm')}
      </Alert>
    </Dialog>
  );
}
