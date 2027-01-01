import {
  Button,
  Callout,
  Dialog,
  DialogBody,
  DialogFooter,
  FormGroup,
  HTMLSelect,
  InputGroup,
  Intent,
  Switch,
  Tag,
} from '@blueprintjs/core';
import React from 'react';
import intl from 'react-intl-universal';
import styles from './MobilePayments.module.scss';
import { AppToaster, Card, Group, Stack } from '@/components';
import { useAccounts } from '@/hooks/query';
import {
  usePaymentGateways,
  useSavePaymentGateway,
  type PaymentGatewaySettings,
} from '@/hooks/query/tanzania-payments';

const DEPOSIT_TYPES = ['cash', 'bank', 'other-current-asset'];

/** Lists the payment gateways under the payment methods preferences. */
export function PaymentGatewaysSettings() {
  const { data: gateways } = usePaymentGateways();
  const [editing, setEditing] = React.useState<string | null>(null);
  const current = gateways?.find((item) => item.gateway === editing);

  return (
    <>
      {gateways?.map((item) => (
        <Card key={item.gateway} style={{ margin: 0 }}>
          <Group position="apart">
            <Stack spacing={4}>
              <Group spacing={10}>
                <strong>{item.gateway}</strong>
                {item.enabled && (
                  <Tag minimal intent={Intent.SUCCESS}>
                    {intl.get('tz_payments.on')}
                  </Tag>
                )}
                {item.enabled && item.sandbox && (
                  <Tag minimal intent={Intent.WARNING}>
                    {intl.get('tz_payments.test_mode')}
                  </Tag>
                )}
              </Group>
              <span>
                {item.hostedPage
                  ? intl.get('tz_payments.card_and_mobile')
                  : item.networks.join(', ')}
              </span>
            </Stack>
            <Button
              text={intl.get('tz_payments.set_up')}
              onClick={() => setEditing(item.gateway)}
              data-testId={`gateway-setup-${item.gateway}`}
            />
          </Group>
        </Card>
      ))}
      {current && (
        <PaymentGatewayDialog
          key={current.gateway}
          settings={current}
          onClose={() => setEditing(null)}
        />
      )}
    </>
  );
}

type PaymentGatewayDialogProps = {
  settings: PaymentGatewaySettings;
  onClose: () => void;
};

/** Edits the keys and the options of a gateway. */
function PaymentGatewayDialog({
  settings,
  onClose,
}: PaymentGatewayDialogProps) {
  const { mutateAsync: saveGateway, isPending } = useSavePaymentGateway();
  const { data: accounts } = useAccounts();

  const [enabled, setEnabled] = React.useState(settings.enabled);
  const [sandbox, setSandbox] = React.useState(settings.sandbox);
  const [accountId, setAccountId] = React.useState(
    String(settings.depositAccountId ?? ''),
  );
  const [credentials, setCredentials] = React.useState<Record<string, string>>(
    {},
  );

  /** Saves the settings, keys that are left empty keep their value. */
  const handleSave = async () => {
    try {
      await saveGateway({
        gateway: settings.gateway,
        enabled,
        sandbox,
        credentials,
        ...(accountId && { depositAccountId: Number(accountId) }),
      });
      AppToaster.show({
        intent: Intent.SUCCESS,
        message: intl.get('tz_payments.saved'),
      });
      onClose();
    } catch {
      AppToaster.show({
        intent: Intent.DANGER,
        message: intl.get('tz_payments.keys_missing'),
      });
    }
  };

  return (
    <Dialog isOpen title={settings.gateway} onClose={onClose}>
      <DialogBody>
        {settings.credentialFields.map((field) => (
          <FormGroup
            key={field}
            label={intl.get(`tz_payments.field.${field}`)}
            labelFor={`tz-${field}`}
          >
            <InputGroup
              id={`tz-${field}`}
              type={/secret|key/i.test(field) ? 'password' : 'text'}
              autoComplete="new-password"
              value={credentials[field] ?? ''}
              placeholder={
                settings.savedFields.includes(field)
                  ? intl.get('tz_payments.key_saved')
                  : ''
              }
              onChange={(event) =>
                setCredentials({ ...credentials, [field]: event.target.value })
              }
            />
          </FormGroup>
        ))}
        <FormGroup label={intl.get('tz_payments.deposit_account')}>
          <HTMLSelect
            fill
            value={accountId}
            onChange={(event) => setAccountId(event.target.value)}
          >
            <option value="">{intl.get('tz_payments.default_account')}</option>
            {accounts
              ?.filter((account) =>
                DEPOSIT_TYPES.includes(String(account.accountType)),
              )
              .map((account) => (
                <option key={account.id} value={account.id}>
                  {account.name}
                </option>
              ))}
          </HTMLSelect>
        </FormGroup>
        <Switch
          checked={sandbox}
          label={intl.get('tz_payments.test_mode')}
          onChange={() => setSandbox(!sandbox)}
        />
        <Switch
          checked={enabled}
          label={intl.get('tz_payments.accept_payments')}
          onChange={() => setEnabled(!enabled)}
        />
        {settings.callbackUrl && (
          <Callout title={intl.get('tz_payments.callback')}>
            <div className={styles.callback}>{settings.callbackUrl}</div>
          </Callout>
        )}
      </DialogBody>
      <DialogFooter
        actions={
          <Button
            intent={Intent.PRIMARY}
            loading={isPending}
            onClick={handleSave}
            text={intl.get('save')}
          />
        }
      />
    </Dialog>
  );
}
