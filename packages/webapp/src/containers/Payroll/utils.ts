import { Intent } from '@blueprintjs/core';
import moment from 'moment';
import intl from 'react-intl-universal';
import { AppToaster } from '@/components';

/** Plain numbers, since the whole payroll is in one currency. */
export const formatAmount = (amount: number): string =>
  amount.toLocaleString('en-US', { maximumFractionDigits: 2 });

export const formatMonth = (month: string): string =>
  moment(`${month}-01`).format('MMMM YYYY');

export const formatDay = (day: string): string =>
  moment(day).format('D MMM YYYY');

/** Shows why the server refused something, in words when it is known. */
export const showError = (error: unknown): void => {
  const type = (error as { data?: { errors?: { type?: string }[] } })?.data
    ?.errors?.[0]?.type;

  // The date lock has a message of its own.
  if (type === 'TRANSACTIONS_DATE_LOCKED') return;
  AppToaster.show({
    intent: Intent.DANGER,
    message: intl
      .get(`payroll.error.${type}`)
      .defaultMessage(intl.get('payroll.error.other')),
  });
};

export const showSuccess = (key: string): void => {
  AppToaster.show({ intent: Intent.SUCCESS, message: intl.get(key) });
};
