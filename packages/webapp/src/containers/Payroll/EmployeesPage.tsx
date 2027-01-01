import {
  Button,
  HTMLTable,
  Intent,
  NonIdealState,
  Spinner,
} from '@blueprintjs/core';
import React, { useState } from 'react';
import intl from 'react-intl-universal';
import { EmployeeDialog } from './EmployeeDialog';
import styles from './Payroll.module.scss';
import { formatAmount, formatDay } from './utils';
import { Can, DashboardPageContent } from '@/components';
import { AbilitySubject, PayrollAction } from '@/constants/abilityOption';
import { useEmployees, type Employee } from '@/hooks/query/payroll';

/** Everyone who is paid by the company. */
export function EmployeesPage() {
  const { data: employees, isLoading } = useEmployees();
  const [open, setOpen] = useState<Employee | 'new' | null>(null);

  return (
    <DashboardPageContent>
      <div className={styles.page}>
        <div className={styles.bar}>
          <Can I={PayrollAction.Edit} a={AbilitySubject.Payroll}>
            <Button
              icon="plus"
              intent={Intent.PRIMARY}
              text={intl.get('payroll.new_employee')}
              onClick={() => setOpen('new')}
            />
          </Can>
        </div>
        {isLoading && <Spinner />}
        {employees?.length === 0 && (
          <NonIdealState
            icon="people"
            title={intl.get('payroll.no_employees')}
            description={intl.get('payroll.no_employees_help')}
          />
        )}
        {!!employees?.length && (
          <div className={styles.scroll}>
            <HTMLTable interactive className={styles.table}>
              <thead>
                <tr>
                  <th>{intl.get('payroll.full_name')}</th>
                  <th>{intl.get('payroll.job_title')}</th>
                  <th>{intl.get('payroll.start_date')}</th>
                  <th>{intl.get('payroll.end_date')}</th>
                  <th className={styles.amount}>
                    {intl.get('payroll.basic_salary')}
                  </th>
                </tr>
              </thead>
              <tbody>
                {employees.map((employee) => (
                  <tr key={employee.id} onClick={() => setOpen(employee)}>
                    <td>{employee.fullName}</td>
                    <td>{employee.jobTitle || '-'}</td>
                    <td>{formatDay(employee.startDate)}</td>
                    <td>
                      {employee.endDate ? formatDay(employee.endDate) : '-'}
                    </td>
                    <td className={styles.amount}>
                      {formatAmount(employee.basicSalary)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </HTMLTable>
          </div>
        )}
        {open && (
          <EmployeeDialog
            employee={open === 'new' ? undefined : open}
            onClose={() => setOpen(null)}
          />
        )}
      </div>
    </DashboardPageContent>
  );
}
