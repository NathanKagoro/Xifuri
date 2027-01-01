import {
  useMutation,
  useQuery,
  useQueryClient,
  type UseQueryResult,
} from '@tanstack/react-query';
import { useApiFetcher } from '../../useRequest';
import { invoicesKeys } from '../invoices/query-keys';
import { paymentLinkKeys } from '../payment-link/query-keys';

export type PaymentGatewaySettings = {
  gateway: string;
  networks: string[];
  hostedPage: boolean;
  enabled: boolean;
  sandbox: boolean;
  credentialFields: string[];
  savedFields: string[];
  depositAccountId: number | null;
  callbackUrl: string | null;
};

export type PaymentOption = {
  gateway: string;
  networks: string[];
  hostedPage: boolean;
};

export type GatewayPayment = {
  reference: string;
  gateway: string;
  status: 'pending' | 'succeeded' | 'failed' | 'review';
  amount: number;
  message?: string | null;
  redirectUrl?: string | null;
};

export type StartPaymentValues = {
  gateway: string;
  network?: string;
  phone: string;
  amount?: number;
};

export type SaveGatewayValues = {
  gateway: string;
  enabled: boolean;
  sandbox: boolean;
  credentials: Record<string, string>;
  depositAccountId?: number | null;
};

/** The invoice to pay, opened by a signed in user or from a shared link. */
export type PaymentSource = { invoiceId: number } | { linkId: string };

const KEY = 'TANZANIA_PAYMENTS';

/** Retrieves the gateways settings. */
export function usePaymentGateways(): UseQueryResult<PaymentGatewaySettings[]> {
  const fetcher = useApiFetcher({ enableCamelCaseTransform: true });

  return useQuery({
    queryKey: [KEY, 'gateways'],
    queryFn: async () => {
      const { data } = await fetcher
        .path('/api/tanzania-payments/gateways')
        .method('get')
        .create()({} as never);
      return data as unknown as PaymentGatewaySettings[];
    },
  });
}

/** Saves the settings of a gateway. */
export function useSavePaymentGateway() {
  const fetcher = useApiFetcher();
  const client = useQueryClient();

  return useMutation({
    mutationFn: ({ gateway, ...values }: SaveGatewayValues) =>
      fetcher
        .path('/api/tanzania-payments/gateways/{gateway}')
        .method('put')
        .create()({ gateway, ...values } as never),
    onSuccess: () => client.invalidateQueries({ queryKey: [KEY] }),
  });
}

/** Retrieves the ways to pay an invoice. */
export function usePaymentOptions(
  source: PaymentSource,
  { enabled = true }: { enabled?: boolean } = {},
): UseQueryResult<PaymentOption[]> {
  const fetcher = useApiFetcher({ enableCamelCaseTransform: true });

  return useQuery({
    queryKey: [KEY, 'options', source],
    enabled,
    queryFn: async () => {
      const { data } =
        'linkId' in source
          ? await fetcher
              .path('/api/payment-links/{linkId}/mobile-payments/options')
              .method('get')
              .create()({ linkId: source.linkId } as never)
          : await fetcher
              .path('/api/tanzania-payments/options')
              .method('get')
              .create()({} as never);
      return data as unknown as PaymentOption[];
    },
  });
}

/** Starts a payment. */
export function useStartPayment(source: PaymentSource) {
  const fetcher = useApiFetcher({ enableCamelCaseTransform: true });

  return useMutation<GatewayPayment, any, StartPaymentValues>({
    mutationFn: async (values) => {
      const { data } =
        'linkId' in source
          ? await fetcher
              .path('/api/payment-links/{linkId}/mobile-payments')
              .method('post')
              .create()({ linkId: source.linkId, ...values } as never)
          : await fetcher
              .path('/api/tanzania-payments/invoices/{invoiceId}/payments')
              .method('post')
              .create()({ invoiceId: source.invoiceId, ...values } as never);
      return data as unknown as GatewayPayment;
    },
  });
}

/** Checks a pending payment every few seconds until it is settled. */
export function usePaymentStatus(
  source: PaymentSource,
  reference: string | null,
): UseQueryResult<GatewayPayment> {
  const fetcher = useApiFetcher({ enableCamelCaseTransform: true });
  const client = useQueryClient();

  return useQuery({
    queryKey: [KEY, 'status', reference],
    enabled: !!reference,
    refetchInterval: (query) =>
      query.state.data && query.state.data.status !== 'pending' ? false : 5000,
    queryFn: async () => {
      const { data } =
        'linkId' in source
          ? await fetcher
              .path(
                '/api/payment-links/{linkId}/mobile-payments/{reference}/check',
              )
              .method('post')
              .create()({ linkId: source.linkId, reference } as never)
          : await fetcher
              .path('/api/tanzania-payments/payments/{reference}/check')
              .method('post')
              .create()({ reference } as never);
      const payment = data as unknown as GatewayPayment;

      if (payment.status === 'succeeded') {
        client.invalidateQueries({ queryKey: invoicesKeys.all() });
        if ('linkId' in source) {
          client.invalidateQueries({
            queryKey: paymentLinkKeys.invoice(source.linkId),
          });
        } else {
          client.invalidateQueries({
            queryKey: invoicesKeys.detail(source.invoiceId),
          });
          client.invalidateQueries({
            queryKey: invoicesKeys.paymentTransactions(source.invoiceId),
          });
        }
      }
      return payment;
    },
  });
}
