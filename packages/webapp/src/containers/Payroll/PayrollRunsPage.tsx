import {
  Button,
  HTMLTable,
  InputGroup,
  Intent,
  NonIdealState,
  Spinner,
  Tag,
} from '@blueprintjs/core';
import moment from 'moment';
import React, { useState } from 'react';
import intl from 'react-intl-universal';
import { useHistory } from 'react-router-dom';
import styles from './Payroll.module.scss';
import { formatAmount, formatMonth, showError } from './utils';
import type { PayrollRunSummary } from '@/hooks/query/payroll';
import { Can, DashboardPageContent } from '@/components';
import { AbilitySubject, PayrollAction } from '@/constants/abilityOption';
import { useCreatePayrollRun, usePayrollRuns } from '@/hooks/query/payroll';

export function PayrollStatusTag({ run }: { run: PayrollRunSummary }) {
  const unpaid = run.payments.filter(({ paid }) => !paid).length;

  if (run.status === 'draft') {
    return (
      <Tag minimal intent={Intent.WARNING}>
        {intl.get('payroll.status.draft')}
      </Tag>
    );
  }
  return (
    <Tag minimal intent={unpaid ? Intent.PRIMARY : Intent.SUCCESS}>
      {unpaid
        ? intl.get('payroll.status.to_pay', { count: unpaid })
        : intl.get('payroll.status.paid')}
    </Tag>
  );
}

/** The payrolls, one for each month. */
export function PayrollRunsPage() {
  const history = useHistory();
  const { data: runs, isLoading } = usePayrollRuns();
  const { mutateAsync: createRun, isPending } = useCreatePayrollRun();
  const [month, setMonth] = useState(moment().format('YYYY-MM'));

  const handleCreate = async () => {
    try {
      const run = await createRun({ month });
      history.push(`/payroll/${run.id}`);
    } catch (error) {
      showError(error);
    }
  };

  return (
    <DashboardPageContent>
      <div className={styles.page}>
        <Can I={PayrollAction.Edit} a={AbilitySubject.Payroll}>
          <div className={styles.bar}>
            <InputGroup
              type="month"
              aria-label={intl.get('payroll.month')}
              value={month}
              onChange={(event) => setMonth(event.target.value)}
            />
            <Button
              intent={Intent.PRIMARY}
              text={intl.get('payroll.start')}
              loading={isPending}
              disabled={!month}
              onClick={handleCreate}
            />
            <Button
              minimal
              icon="people"
              text={intl.get('payroll.employees')}
              onClick={() => history.push('/payroll/employees')}
            />
          </div>
        </Can>
        {isLoading && <Spinner />}
        {runs?.length === 0 && (
          <NonIdealState
            icon="bank-account"
            title={intl.get('payroll.no_runs')}
            description={intl.get('payroll.no_runs_help')}
          />
        )}
        {!!runs?.length && (
          <div className={styles.scroll}>
            <HTMLTable interactive className={styles.table}>
              <thead>
                <tr>
                  <th>{intl.get('payroll.month')}</th>
                  <th>{intl.get('payroll.status')}</th>
                  <th className={styles.amount}>
                    {intl.get('payroll.employees')}
                  </th>
                  <th className={styles.amount}>{intl.get('payroll.gross')}</th>
                  <th className={styles.amount}>{intl.get('payroll.net')}</th>
                </tr>
              </thead>
              <tbody>
                {runs.map((run) => (
                  <tr
                    key={run.id}
                    onClick={() => history.push(`/payroll/${run.id}`)}
                  >
                    <td>{formatMonth(run.month)}</td>
                    <td>
                      <PayrollStatusTag run={run} />
                    </td>
                    <td className={styles.amount}>{run.employees}</td>
                    <td className={styles.amount}>
                      {formatAmount(run.totals.gross)}
                    </td>
                    <td className={styles.amount}>
                      {formatAmount(run.totals.net)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </HTMLTable>
          </div>
        )}
      </div>
    </DashboardPageContent>
  );
}
