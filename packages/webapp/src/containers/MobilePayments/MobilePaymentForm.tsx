import {
  Button,
  Callout,
  FormGroup,
  InputGroup,
  Intent,
  Spinner,
} from '@blueprintjs/core';
import React from 'react';
import intl from 'react-intl-universal';
import styles from './MobilePayments.module.scss';
import { Stack } from '@/components';
import {
  usePaymentOptions,
  usePaymentStatus,
  useStartPayment,
  type PaymentSource,
} from '@/hooks/query/tanzania-payments';

const CARD = 'card';

const PREFIXES: Array<[string, RegExp]> = [
  ['M-Pesa', /^7[4569]/],
  ['Mixx by Yas', /^(6[57]|7[17])/],
  ['Airtel Money', /^(6[89]|78)/],
  ['HaloPesa', /^6[123]/],
];

/** Suggests the network of the typed number. */
const suggestNetwork = (phone: string): string | undefined => {
  const local = phone.replace(/\D/g, '').replace(/^(00255|255|0)/, '');

  return PREFIXES.find(([, pattern]) => pattern.test(local))?.[0];
};

/** Reads the error that the server sent. */
const readError = (error: any): string => {
  const { type, message } = error?.data?.errors?.[0] ?? {};

  return (
    message ||
    intl.get(`tz_payments.error.${type}`) ||
    intl.get('tz_payments.error')
  );
};

type MobilePaymentFormProps = {
  source: PaymentSource;
  dueAmount: number;
  defaultPhone?: string;
  /** Shown when no gateway is set up. */
  emptyState?: React.ReactNode;
};

/**
 * Asks for the network and the phone, sends the payment prompt, then waits
 * until the gateway confirms the payment.
 */
export function MobilePaymentForm({
  source,
  dueAmount,
  defaultPhone = '',
  emptyState = null,
}: MobilePaymentFormProps) {
  const { data: options, isLoading } = usePaymentOptions(source);
  const startPayment = useStartPayment(source);

  const [phone, setPhone] = React.useState(defaultPhone);
  const [chosen, setChosen] = React.useState<string | null>(null);
  const [amount, setAmount] = React.useState(String(Math.ceil(dueAmount)));
  const [reference, setReference] = React.useState<string | null>(null);

  const { data: payment } = usePaymentStatus(source, reference);

  // Every network is offered once, by the first gateway that supports it.
  const networks = React.useMemo(() => {
    const byNetwork = new Map<string, string>();

    options?.forEach((option) =>
      option.networks.forEach((network) => {
        if (!byNetwork.has(network)) byNetwork.set(network, option.gateway);
      }),
    );
    const cardGateway = options?.find((option) => option.hostedPage)?.gateway;
    if (cardGateway) byNetwork.set(CARD, cardGateway);

    return byNetwork;
  }, [options]);

  const suggested = suggestNetwork(phone);
  const selected =
    chosen ?? (suggested && networks.has(suggested) ? suggested : null);

  /** Sends the payment request. */
  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!selected) return;

    // Opened before waiting, otherwise browsers block the new tab.
    const cardPage = selected === CARD ? window.open('', '_blank') : null;
    try {
      const started = await startPayment.mutateAsync({
        gateway: networks.get(selected) as string,
        network: selected === CARD ? undefined : selected,
        phone,
        amount: Number(amount),
      });
      if (cardPage && started.redirectUrl) {
        cardPage.opener = null;
        cardPage.location.href = started.redirectUrl;
      } else {
        cardPage?.close();
      }
      setReference(started.reference);
    } catch {
      cardPage?.close();
    }
  };

  if (isLoading) {
    return <Spinner size={20} />;
  }
  if (networks.size === 0) {
    return <>{emptyState}</>;
  }
  if (reference) {
    const status = payment?.status ?? 'pending';

    return (
      <div className={styles.status} data-testId="mobile-payment-status">
        {status === 'pending' && <Spinner size={30} />}
        <p>{intl.get(`tz_payments.status.${status}`)}</p>
        {status === 'failed' && (
          <Button
            text={intl.get('tz_payments.try_again')}
            onClick={() => setReference(null)}
          />
        )}
      </div>
    );
  }
  return (
    <form onSubmit={handleSubmit}>
      <Stack spacing={12}>
        <FormGroup
          label={intl.get('tz_payments.phone')}
          labelFor="tz-phone"
          style={{ margin: 0 }}
        >
          <InputGroup
            id="tz-phone"
            type="tel"
            large
            value={phone}
            placeholder="0712 345 678"
            onChange={(event) => setPhone(event.target.value)}
            required
          />
        </FormGroup>

        <FormGroup
          label={intl.get('tz_payments.pay_with')}
          style={{ margin: 0 }}
        >
          <div className={styles.networks}>
            {[...networks.keys()].map((network) => (
              <Button
                key={network}
                className={styles.network}
                active={selected === network}
                intent={selected === network ? Intent.PRIMARY : Intent.NONE}
                text={network === CARD ? intl.get('tz_payments.card') : network}
                onClick={() => setChosen(network)}
              />
            ))}
          </div>
        </FormGroup>

        <FormGroup
          label={intl.get('tz_payments.amount')}
          labelFor="tz-amount"
          style={{ margin: 0 }}
        >
          <InputGroup
            id="tz-amount"
            type="number"
            large
            min={1}
            max={Math.ceil(dueAmount)}
            step={1}
            value={amount}
            onChange={(event) => setAmount(event.target.value)}
            required
          />
        </FormGroup>

        {startPayment.isError && (
          <Callout intent={Intent.DANGER}>
            {readError(startPayment.error)}
          </Callout>
        )}
        <Button
          type="submit"
          large
          fill
          intent={Intent.PRIMARY}
          disabled={!selected}
          loading={startPayment.isPending}
          text={intl.get('tz_payments.send_request')}
        />
      </Stack>
    </form>
  );
}
