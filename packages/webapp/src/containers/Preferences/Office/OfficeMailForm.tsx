import { Button, FormGroup, InputGroup, Intent } from '@blueprintjs/core';
import React from 'react';
import intl from 'react-intl-universal';
import styles from './Office.module.scss';
import { AppToaster } from '@/components';
import { useSaveOfficeMail, type OfficeOverview } from '@/hooks/query/office';

/** Fills the server of the common providers from the address. */
const findHost = (address: string) => {
  const domain = address.split('@')[1]?.toLowerCase();
  if (domain === 'gmail.com') return 'smtp.gmail.com';
  if (['outlook.com', 'hotmail.com', 'live.com'].includes(domain)) {
    return 'smtp-mail.outlook.com';
  }
  return '';
};

/** The email account that the office sends its invoices from. */
export function OfficeMailForm({ mail }: Pick<OfficeOverview, 'mail'>) {
  const { mutate: save, isPending } = useSaveOfficeMail();
  const [values, setValues] = React.useState({
    fromName: mail?.fromName ?? '',
    fromAddress: mail?.fromAddress ?? '',
    host: mail?.host ?? '',
    port: String(mail?.port ?? 587),
    username: mail?.username ?? '',
    password: '',
  });
  const change = (name: string, value: string) =>
    setValues((current) => ({ ...current, [name]: value }));

  /** The address usually says the rest of the account. */
  const handleAddressBlur = () =>
    setValues((current) => ({
      ...current,
      host: current.host || findHost(current.fromAddress),
      username: current.username || current.fromAddress,
    }));

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    const port = Number(values.port);

    save(
      {
        ...values,
        port,
        // The other ports start without TLS and then switch to it.
        secure: port === 465,
        password: values.password || undefined,
      },
      {
        onSuccess: () => {
          change('password', '');
          AppToaster.show({
            intent: Intent.SUCCESS,
            message: intl.get('office.mail_saved'),
          });
        },
        onError: () =>
          AppToaster.show({
            intent: Intent.DANGER,
            message: intl.get('office.mail_invalid'),
          }),
      },
    );
  };

  const field = (
    name: keyof typeof values,
    props: React.ComponentProps<typeof InputGroup> = {},
  ) => (
    <FormGroup
      label={intl.get(
        `office.mail_${name.replace(/[A-Z]/g, (letter) => `_${letter.toLowerCase()}`)}`,
      )}
      labelFor={`office-${name}`}
    >
      <InputGroup
        id={`office-${name}`}
        value={values[name]}
        onChange={(event) => change(name, event.target.value)}
        {...props}
      />
    </FormGroup>
  );

  return (
    <form onSubmit={handleSubmit}>
      <div className={styles.fields}>
        {field('fromName', { required: true })}
        {field('fromAddress', {
          required: true,
          type: 'email',
          onBlur: handleAddressBlur,
        })}
        {field('host', { required: true })}
        {field('port', { required: true, type: 'number', min: 1, max: 65535 })}
        {field('username', { autoComplete: 'off' })}
        {field('password', {
          type: 'password',
          autoComplete: 'new-password',
          placeholder: mail?.hasPassword
            ? intl.get('office.mail_password_saved')
            : '',
        })}
      </div>
      <Button
        type="submit"
        intent={Intent.PRIMARY}
        loading={isPending}
        text={intl.get('save')}
      />
    </form>
  );
}
