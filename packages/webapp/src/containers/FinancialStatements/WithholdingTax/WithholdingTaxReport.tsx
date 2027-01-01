import {
  Button,
  ControlGroup,
  HTMLTable,
  InputGroup,
  NonIdealState,
  Spinner,
} from '@blueprintjs/core';
import moment from 'moment';
import React from 'react';
import intl from 'react-intl-universal';
import styles from './WithholdingTaxReport.module.scss';
import type {
  WithholdingTaxGroup,
  WithholdingTaxRow,
} from '@/hooks/query/withholding-tax';
import { DashboardPageContent, Money } from '@/components';
import { useWithholdingTaxReport } from '@/hooks/query/withholding-tax';
import { downloadCsv } from '@/utils/csv';

const COLUMNS: Array<{
  key: keyof WithholdingTaxRow;
  label: string;
  isAmount?: boolean;
}> = [
  { key: 'date', label: 'date' },
  { key: 'contactName', label: 'withholding.report.name' },
  { key: 'contactTaxNumber', label: 'withholding.report.tin' },
  { key: 'paymentNumber', label: 'payment_no' },
  { key: 'certificateNo', label: 'withholding.report.certificate' },
  { key: 'paymentAmount', label: 'withholding.report.payment', isAmount: true },
  { key: 'taxAmount', label: 'withholding.report.tax', isAmount: true },
  { key: 'vatAmount', label: 'withholding.report.vat', isAmount: true },
];

/** Lists the tax that was withheld from and by this company. */
export function WithholdingTaxReport() {
  const [fromDate, setFromDate] = React.useState(
    moment().startOf('month').format('YYYY-MM-DD'),
  );
  const [toDate, setToDate] = React.useState(
    moment().endOf('month').format('YYYY-MM-DD'),
  );
  const { data: report, isLoading } = useWithholdingTaxReport(fromDate, toDate);

  const renderGroup = (
    title: string,
    name: string,
    group: WithholdingTaxGroup,
  ) => (
    <section className={styles.group} data-testid={`withholding-${name}`}>
      <header className={styles.header}>
        <h2>{intl.get(title)}</h2>
        {group.rows.length > 0 && (
          <Button
            small
            icon={'download'}
            text={'CSV'}
            onClick={() =>
              downloadCsv(
                `withholding-${name}-${fromDate}-${toDate}.csv`,
                COLUMNS.map(({ key, label }) => ({
                  label: intl.get(label),
                  value: (row: WithholdingTaxRow) => row[key],
                })),
                group.rows,
              )
            }
          />
        )}
      </header>
      {group.rows.length === 0 ? (
        <p>{intl.get('withholding.report.empty')}</p>
      ) : (
        <div className={styles.scroll}>
          <HTMLTable compact className={styles.table}>
            <thead>
              <tr>
                {COLUMNS.map(({ key, label, isAmount }) => (
                  <th key={key} className={isAmount ? styles.amount : ''}>
                    {intl.get(label)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {group.rows.map((row) => (
                <tr key={`${row.type}-${row.paymentId}`}>
                  {COLUMNS.map(({ key, isAmount }) => (
                    <td key={key} className={isAmount ? styles.amount : ''}>
                      {isAmount ? (
                        <Money
                          amount={row[key]}
                          currency={report?.currencyCode}
                        />
                      ) : (
                        row[key] || '-'
                      )}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr>
                <th colSpan={6}>{intl.get('total')}</th>
                <th className={styles.amount}>
                  <Money
                    amount={group.totalTaxAmount}
                    currency={report?.currencyCode}
                  />
                </th>
                <th className={styles.amount}>
                  <Money
                    amount={group.totalVatAmount}
                    currency={report?.currencyCode}
                  />
                </th>
              </tr>
            </tfoot>
          </HTMLTable>
        </div>
      )}
    </section>
  );

  return (
    <DashboardPageContent>
      <div className={styles.page}>
        <ControlGroup className={styles.dates}>
          <InputGroup
            type={'date'}
            aria-label={intl.get('from_date')}
            value={fromDate}
            onChange={(event) => setFromDate(event.target.value)}
          />
          <InputGroup
            type={'date'}
            aria-label={intl.get('to_date')}
            value={toDate}
            onChange={(event) => setToDate(event.target.value)}
          />
        </ControlGroup>

        {isLoading && <Spinner />}
        {report && (
          <>
            {renderGroup(
              'withholding.report.from_suppliers',
              'suppliers',
              report.fromSuppliers,
            )}
            {renderGroup(
              'withholding.report.from_customers',
              'customers',
              report.fromCustomers,
            )}
          </>
        )}
        {!isLoading && !report && (
          <NonIdealState title={intl.get('withholding.report.failed')} />
        )}
      </div>
    </DashboardPageContent>
  );
}
