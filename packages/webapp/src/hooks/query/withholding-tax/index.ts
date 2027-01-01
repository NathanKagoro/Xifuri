import { useQuery, type UseQueryResult } from '@tanstack/react-query';
import { useApiFetcher } from '../../useRequest';

export type WithholdingTaxRow = {
  paymentId: number;
  type: 'payment' | 'expense';
  date: string;
  contactName: string;
  contactTaxNumber: string | null;
  paymentNumber: string | null;
  certificateNo: string | null;
  paymentAmount: number;
  taxAmount: number;
  vatAmount: number;
};

export type WithholdingTaxGroup = {
  rows: WithholdingTaxRow[];
  totalTaxAmount: number;
  totalVatAmount: number;
};

export type WithholdingTaxReport = {
  currencyCode: string;
  fromCustomers: WithholdingTaxGroup;
  fromSuppliers: WithholdingTaxGroup;
};

export const WITHHOLDING_TAX_REPORT = 'WITHHOLDING_TAX_REPORT';

/** Retrieves the tax withheld in the given dates. */
export function useWithholdingTaxReport(
  fromDate: string,
  toDate: string,
): UseQueryResult<WithholdingTaxReport> {
  const fetcher = useApiFetcher({ enableCamelCaseTransform: true });

  return useQuery({
    queryKey: [WITHHOLDING_TAX_REPORT, fromDate, toDate],
    enabled: !!fromDate && !!toDate,
    queryFn: async () => {
      const { data } = await fetcher
        .path('/api/reports/withholding-tax')
        .method('get')
        .create()({ fromDate, toDate } as never);
      return data as unknown as WithholdingTaxReport;
    },
  });
}
