import {
  Alert,
  Button,
  Callout,
  HTMLSelect,
  HTMLTable,
  Intent,
  Menu,
  MenuItem,
  Popover,
  Spinner,
} from '@blueprintjs/core';
import React, { useState } from 'react';
import intl from 'react-intl-universal';
import { useHistory, useParams } from 'react-router-dom';
import { downloadList, LISTS } from './lists';
import { PaymentDialog } from './PaymentDialog';
import styles from './Payroll.module.scss';
import { PayrollStatusTag } from './PayrollRunsPage';
import { PayslipDialog } from './PayslipDialog';
import {
  formatAmount,
  formatDay,
  formatMonth,
  showError,
  showSuccess,
} from './utils';
import { DashboardPageContent } from '@/components';
import { AbilitySubject, PayrollAction } from '@/constants/abilityOption';
import {
  SDL_MODES,
  useApprovePayrollRun,
  useDeletePayrollPayment,
  useDeletePayrollRun,
  useEditPayrollRun,
  usePayrollRun,
  useReopenPayrollRun,
  type PayrollPayment,
  type PayrollTotals,
  type Payslip,
} from '@/hooks/query/payroll';
import { useApiDownload } from '@/hooks/useApiDownload';
import { useAbilityContext } from '@/hooks/utils';

const COLUMNS: { label: string; field: keyof PayrollTotals }[] = [
  { label: 'payroll.gross', field: 'gross' },
  { label: 'payroll.nssf', field: 'nssfEmployee' },
  { label: 'payroll.paye', field: 'paye' },
  { label: 'payroll.student_loan', field: 'studentLoan' },
  { label: 'payroll.other_deductions', field: 'otherDeductions' },
  { label: 'payroll.net', field: 'net' },
];

type Question = 'approve' | 'reopen' | 'delete';

/** The payroll of one month: check it, approve it and mark it as paid. */
export function PayrollRunPage() {
  const id = Number(useParams<{ id: string }>().id);
  const history = useHistory();
  const canEdit = useAbilityContext().can(
    PayrollAction.Edit,
    AbilitySubject.Payroll,
  );
  const { data: run, isLoading } = usePayrollRun(id);
  const { mutateAsync: download, isPending: isPrinting } = useApiDownload();
  const { mutateAsync: editRun } = useEditPayrollRun();
  const { mutateAsync: deletePayment } = useDeletePayrollPayment();
  const approve = useApprovePayrollRun();
  const reopen = useReopenPayrollRun();
  const remove = useDeletePayrollRun();

  const [question, setQuestion] = useState<Question | null>(null);
  const [payslip, setPayslip] = useState<Payslip | null>(null);
  const [payment, setPayment] = useState<PayrollPayment | null>(null);

  if (isLoading) return <Spinner />;
  if (!run) return <Callout>{intl.get('payroll.error.other')}</Callout>;

  const isDraft = run.status === 'draft';
  const canChange = isDraft && canEdit;

  const attempt = async (work: () => Promise<unknown>) => {
    try {
      await work();
      return true;
    } catch (error) {
      showError(error);
      return false;
    }
  };

  const handleConfirm = async () => {
    const action = { approve, reopen, delete: remove }[question as Question];
    setQuestion(null);
    const isDone = await attempt(() => action.mutateAsync({ id }));

    if (isDone && question === 'approve') showSuccess('payroll.approved');
    if (isDone && question === 'delete') history.push('/payroll');
  };

  const print = (path: string, name: string) =>
    void attempt(() =>
      download({ path: `payroll/runs/${id}/${path}`, name: `${name}.pdf` }),
    );

  return (
    <DashboardPageContent>
      <div className={styles.page}>
        <div className={styles.bar}>
          <h2>{formatMonth(run.month)}</h2>
          <PayrollStatusTag run={run} />
          <Button
            icon="print"
            text={intl.get('payroll.print_all')}
            loading={isPrinting}
            onClick={() => print('payslips.pdf', `payslips-${run.month}`)}
          />
          <Popover
            content={
              <Menu>
                {LISTS.map((list) => (
                  <MenuItem
                    key={list}
                    text={intl.get(`payroll.list.${list}`)}
                    onClick={() => downloadList(run, list)}
                  />
                ))}
              </Menu>
            }
          >
            <Button
              icon="download"
              rightIcon="caret-down"
              text={intl.get('payroll.lists')}
            />
          </Popover>
          {canChange && (
            <>
              <Button
                minimal
                intent={Intent.DANGER}
                text={intl.get('payroll.delete')}
                onClick={() => setQuestion('delete')}
              />
              <Button
                intent={Intent.PRIMARY}
                text={intl.get('payroll.approve')}
                loading={approve.isPending}
                onClick={() => setQuestion('approve')}
              />
            </>
          )}
          {!isDraft && canEdit && run.payments.every(({ paid }) => !paid) && (
            <Button
              text={intl.get('payroll.reopen')}
              loading={reopen.isPending}
              onClick={() => setQuestion('reopen')}
            />
          )}
        </div>

        <div className={styles.totals}>
          <div>
            <span>{intl.get('payroll.net')}</span>
            <strong>{formatAmount(run.totals.net)}</strong>
          </div>
          <div>
            <span>{intl.get('payroll.company_cost')}</span>
            <strong>
              {formatAmount(
                run.totals.gross +
                  run.totals.nssfEmployer +
                  run.totals.sdl +
                  run.totals.wcf,
              )}
            </strong>
          </div>
          <div>
            <label htmlFor="payroll-sdl">{intl.get('payroll.sdl_mode')}</label>
            <HTMLSelect
              id="payroll-sdl"
              disabled={!canChange}
              value={run.sdlMode}
              onChange={({ target }) =>
                void attempt(() => editRun({ id, sdlMode: target.value }))
              }
            >
              {SDL_MODES.map((mode) => (
                <option key={mode} value={mode}>
                  {intl.get(`payroll.sdl_mode.${mode}`, {
                    count: run.rates.sdlMinimumEmployees,
                  })}
                </option>
              ))}
            </HTMLSelect>
          </div>
        </div>

        {canChange && (
          <p className={styles.intro}>{intl.get('payroll.draft_help')}</p>
        )}
        <div className={styles.scroll}>
          <HTMLTable interactive={canChange} className={styles.table}>
            <thead>
              <tr>
                <th>{intl.get('payroll.full_name')}</th>
                {COLUMNS.map(({ label, field }) => (
                  <th key={field} className={styles.amount}>
                    {intl.get(label)}
                  </th>
                ))}
                <th />
              </tr>
            </thead>
            <tbody>
              {run.payslips.map((item) => (
                <tr key={item.id} onClick={() => canChange && setPayslip(item)}>
                  <td>{item.employee.fullName}</td>
                  {COLUMNS.map(({ field }) => (
                    <td
                      key={field}
                      className={`${styles.amount} ${item[field] < 0 ? styles.negative : ''}`}
                    >
                      {formatAmount(item[field])}
                    </td>
                  ))}
                  <td>
                    <Button
                      small
                      minimal
                      icon="print"
                      aria-label={intl.get('payroll.print', {
                        name: item.employee.fullName,
                      })}
                      onClick={(event) => {
                        event.stopPropagation();
                        print(
                          `payslips/${item.id}/pdf`,
                          `payslip-${run.month}-${item.employee.fullName}`,
                        );
                      }}
                    />
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr>
                <th>{intl.get('total')}</th>
                {COLUMNS.map(({ field }) => (
                  <th key={field} className={styles.amount}>
                    {formatAmount(run.totals[field])}
                  </th>
                ))}
                <th />
              </tr>
            </tfoot>
          </HTMLTable>
        </div>

        <h3>{intl.get('payroll.to_pay')}</h3>
        {isDraft && <p>{intl.get('payroll.to_pay_draft')}</p>}
        <div className={styles.scroll}>
          <HTMLTable className={styles.table}>
            <tbody>
              {run.payments.map((item) => (
                <tr key={item.kind} data-testid={`payment-${item.kind}`}>
                  <td>{intl.get(`payroll.kind.${item.kind}`)}</td>
                  <td className={styles.amount}>{formatAmount(item.amount)}</td>
                  <td>
                    {item.paid
                      ? [
                          intl.get('payroll.paid', {
                            date: formatDay(item.paid.date),
                          }),
                          item.paid.referenceNo,
                        ]
                          .filter(Boolean)
                          .join(', ')
                      : item.dueDate &&
                        intl.get('payroll.due', {
                          date: formatDay(item.dueDate),
                        })}
                  </td>
                  <td className={styles.amount}>
                    {!isDraft && canEdit && !item.paid && (
                      <Button
                        small
                        text={intl.get('payment_proof.mark_as_paid')}
                        onClick={() => setPayment(item)}
                      />
                    )}
                    {canEdit && item.paid && (
                      <Button
                        small
                        minimal
                        text={intl.get('payroll.undo')}
                        onClick={() =>
                          void attempt(() =>
                            deletePayment({
                              id,
                              paymentId: (item.paid as { id: number }).id,
                            }),
                          )
                        }
                      />
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </HTMLTable>
        </div>

        {payslip && (
          <PayslipDialog
            runId={id}
            payslip={payslip}
            onClose={() => setPayslip(null)}
          />
        )}
        {payment && (
          <PaymentDialog
            runId={id}
            payment={payment}
            onClose={() => setPayment(null)}
          />
        )}
        <Alert
          isOpen={!!question}
          intent={question === 'approve' ? Intent.PRIMARY : Intent.DANGER}
          confirmButtonText={question ? intl.get(`payroll.${question}`) : ''}
          cancelButtonText={intl.get('cancel')}
          onCancel={() => setQuestion(null)}
          onConfirm={handleConfirm}
        >
          {question && intl.get(`payroll.${question}_confirm`)}
        </Alert>
      </div>
    </DashboardPageContent>
  );
}
