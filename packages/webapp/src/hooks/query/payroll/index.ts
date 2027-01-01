import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useApiFetcher } from '../../useRequest';

export const TAX_TYPES = ['resident', 'second_job', 'non_resident'] as const;
export const SDL_MODES = ['auto', 'yes', 'no'] as const;

export interface Allowance {
  name: string;
  amount: number;
  isTaxFree?: boolean;
}

export interface Deduction {
  name: string;
  amount: number;
  accountId?: number | null;
}

export interface PayAmounts {
  basicSalary: number;
  allowances: Allowance[];
  deductions: Deduction[];
}

export interface EmployeeValues extends PayAmounts {
  fullName: string;
  employeeNo?: string | null;
  jobTitle?: string | null;
  taxNumber?: string | null;
  nssfNumber?: string | null;
  email?: string | null;
  phone?: string | null;
  bankName?: string | null;
  bankAccount?: string | null;
  startDate: string;
  endDate?: string | null;
  taxType: (typeof TAX_TYPES)[number];
  paysNssf: boolean;
  hasStudentLoan: boolean;
}

export interface Employee extends EmployeeValues {
  id: number;
}

export interface PayrollTotals {
  basicSalary: number;
  gross: number;
  taxable: number;
  paye: number;
  nssfEmployee: number;
  nssfEmployer: number;
  studentLoan: number;
  otherDeductions: number;
  sdl: number;
  wcf: number;
  net: number;
}

export interface Payslip extends PayrollTotals, PayAmounts {
  id: number;
  employeeId: number;
  employee: EmployeeValues;
}

export interface PayrollPayment {
  kind: string;
  amount: number;
  dueDate: string | null;
  paid: {
    id: number;
    date: string;
    method: string | null;
    referenceNo: string | null;
  } | null;
}

export interface PayrollRunSummary {
  id: number;
  month: string;
  status: 'draft' | 'approved';
  sdlMode: (typeof SDL_MODES)[number];
  paysSdl: boolean;
  employees: number;
  totals: PayrollTotals;
  payments: PayrollPayment[];
}

export interface PayrollRun extends PayrollRunSummary {
  rates: PayrollRates;
  payslips: Payslip[];
}

export interface PayrollRates {
  paye: { above: number; rate: number }[];
  secondJob: number;
  nonResident: number;
  nssfEmployee: number;
  nssfEmployer: number;
  sdl: number;
  sdlMinimumEmployees: number;
  wcf: number;
  studentLoan: number;
}

export interface DatedRates {
  /** Only the rates that the office added have one. */
  id?: number;
  effectiveFrom: string;
  rates: PayrollRates;
}

export interface PayrollPaymentValues {
  kind: string;
  paymentDate: string;
  paymentAccountId: number;
  paymentMethod?: string;
  referenceNo?: string;
}

const KEY = 'PAYROLL';

/** The pages show the errors themselves. */
function usePayrollFetcher() {
  return useApiFetcher({ enableCamelCaseTransform: true });
}

function usePayrollQuery<T>(path: string, params: object = {}) {
  const fetcher = usePayrollFetcher();

  return useQuery({
    queryKey: [KEY, path, params],
    queryFn: async () => {
      const { data } = await fetcher
        .path(`/api/payroll/${path}` as '/api/payroll/runs')
        .method('get')
        .create()(params as never);
      return data as unknown as T;
    },
  });
}

function usePayrollMutation<Values, Result = unknown>(
  method: 'post' | 'put' | 'delete',
  path: string,
) {
  const fetcher = usePayrollFetcher();
  const client = useQueryClient();

  return useMutation({
    mutationFn: async (values: Values) => {
      const { data } = await (
        fetcher.path(`/api/payroll/${path}` as '/api/payroll/runs') as any
      )
        .method(method)
        .create()(values);
      return data as Result;
    },
    // The payroll also changes the accounts and the reports.
    onSuccess: () => client.invalidateQueries(),
  });
}

type WithId<T = object> = T & { id: number };

export const useEmployees = () => usePayrollQuery<Employee[]>('employees');
export const useCreateEmployee = () =>
  usePayrollMutation<EmployeeValues>('post', 'employees');
export const useEditEmployee = () =>
  usePayrollMutation<WithId<EmployeeValues>>('put', 'employees/{id}');
export const useDeleteEmployee = () =>
  usePayrollMutation<WithId>('delete', 'employees/{id}');

export const usePayrollRates = () => usePayrollQuery<DatedRates[]>('rates');
export const useSavePayrollRates = () =>
  usePayrollMutation<DatedRates>('put', 'rates');
export const useDeletePayrollRates = () =>
  usePayrollMutation<WithId>('delete', 'rates/{id}');

export const usePayrollRuns = () =>
  usePayrollQuery<PayrollRunSummary[]>('runs');
export const usePayrollRun = (id: number) =>
  usePayrollQuery<PayrollRun>('runs/{id}', { id });
export const useCreatePayrollRun = () =>
  usePayrollMutation<{ month: string }, PayrollRun>('post', 'runs');
export const useEditPayrollRun = () =>
  usePayrollMutation<WithId<{ sdlMode: string }>>('put', 'runs/{id}');
export const useDeletePayrollRun = () =>
  usePayrollMutation<WithId>('delete', 'runs/{id}');
export const useApprovePayrollRun = () =>
  usePayrollMutation<WithId>('post', 'runs/{id}/approve');
export const useReopenPayrollRun = () =>
  usePayrollMutation<WithId>('post', 'runs/{id}/reopen');

export const useEditPayslip = () =>
  usePayrollMutation<WithId<PayAmounts & { payslipId: number }>>(
    'put',
    'runs/{id}/payslips/{payslipId}',
  );
export const useDeletePayslip = () =>
  usePayrollMutation<WithId<{ payslipId: number }>>(
    'delete',
    'runs/{id}/payslips/{payslipId}',
  );

export const useAddPayrollPayment = () =>
  usePayrollMutation<WithId<PayrollPaymentValues>>(
    'post',
    'runs/{id}/payments',
  );
export const useDeletePayrollPayment = () =>
  usePayrollMutation<WithId<{ paymentId: number }>>(
    'delete',
    'runs/{id}/payments/{paymentId}',
  );
