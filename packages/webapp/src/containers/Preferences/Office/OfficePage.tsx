import { Button, Callout, Intent, Spinner } from '@blueprintjs/core';
import moment from 'moment';
import React, { useEffect } from 'react';
import intl from 'react-intl-universal';
import styles from './Office.module.scss';
import { OfficeMailForm } from './OfficeMailForm';
import { AppToaster, Card, Stack } from '@/components';
import {
  useOffice,
  useStartBackup,
  type OfficeOverview,
} from '@/hooks/query/office';
import { useChangePreferencesPageTitle } from '@/hooks/state';
import { useApiDownload } from '@/hooks/useApiDownload';
import { copyText } from '@/utils/copy-text';

/** The computer of the office that runs the app. */
export function OfficePage() {
  const changeTitle = useChangePreferencesPageTitle();
  const { data: office, isError } = useOffice();

  useEffect(() => {
    changeTitle(intl.get('office.title'));
  }, [changeTitle]);

  if (isError) {
    return (
      <div className={styles.page}>
        <Callout>{intl.get('office.owner_only')}</Callout>
      </div>
    );
  }
  if (!office) return <Spinner size={30} />;

  return (
    <div className={styles.page}>
      <Stack spacing={16}>
        <Addresses addresses={office.addresses} />
        {office.invites.length > 0 && <Invites invites={office.invites} />}
        <Backups office={office} />
        <Section title="office.mail" help="office.mail_help">
          {office.waitingEmails > 0 && (
            <Callout intent={Intent.WARNING}>
              {intl.get('office.mail_waiting', { count: office.waitingEmails })}
            </Callout>
          )}
          <OfficeMailForm mail={office.mail} />
        </Section>
      </Stack>
    </div>
  );
}

interface SectionProps {
  title: string;
  help: string;
  children: React.ReactNode;
}

function Section({ title, help, children }: SectionProps) {
  return (
    <Card style={{ margin: 0 }}>
      <h3>{intl.get(title)}</h3>
      <p>{intl.get(help)}</p>
      {children}
    </Card>
  );
}

function CopyButton({ text }: { text: string }) {
  const copy = async () => {
    try {
      await copyText(text);
      AppToaster.show({
        intent: Intent.SUCCESS,
        message: intl.get('office.copied'),
      });
    } catch {
      AppToaster.show({
        intent: Intent.DANGER,
        message: intl.get('office.copy_failed'),
      });
    }
  };
  return (
    <Button icon="duplicate" text={intl.get('office.copy')} onClick={copy} />
  );
}

function Addresses({ addresses }: Pick<OfficeOverview, 'addresses'>) {
  return (
    <Section title="office.addresses" help="office.addresses_help">
      {addresses.map((address) => (
        <div key={address} className={styles.row}>
          <span className={styles.address}>{address}</span>
          <CopyButton text={address} />
        </div>
      ))}
      {addresses.length === 0 && (
        <Callout intent={Intent.WARNING}>
          {intl.get('office.no_address')}
        </Callout>
      )}
    </Section>
  );
}

function Invites({ invites }: Pick<OfficeOverview, 'invites'>) {
  return (
    <Section title="office.invites" help="office.invites_help">
      {invites.map(({ email, link }) => (
        <div key={link} className={styles.row}>
          <span>{email}</span>
          <CopyButton text={link} />
        </div>
      ))}
    </Section>
  );
}

function Backups({ office }: { office: OfficeOverview }) {
  const { mutate: startBackup, isPending } = useStartBackup();
  const { mutate: download, isPending: isDownloading } = useApiDownload();

  return (
    <Section title="office.backups" help="office.backups_help">
      {office.backupError && (
        <Callout intent={Intent.DANGER}>
          {intl.get('office.backup_failed', { reason: office.backupError })}
        </Callout>
      )}
      {office.backups.slice(0, 7).map(({ name, size, createdAt }) => (
        <div key={name} className={styles.row}>
          <span>
            {moment(createdAt).format('lll')} (
            {Math.max(size / 1048576, 0.1).toFixed(1)} MB)
          </span>
          <Button
            icon="download"
            text={intl.get('office.download')}
            disabled={isDownloading}
            onClick={() => download({ path: `office/backups/${name}`, name })}
          />
        </div>
      ))}
      {office.backups.length === 0 && <p>{intl.get('office.no_backups')}</p>}
      <p>{office.backupFolder}</p>
      <Button
        intent={Intent.PRIMARY}
        text={intl.get('office.backup_now')}
        loading={isPending || office.isBackingUp}
        onClick={() => startBackup()}
      />
    </Section>
  );
}
