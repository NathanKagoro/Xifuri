import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  useAuthOrganizationId,
  useAuthToken,
} from '@/hooks/state/authentication';
import { downloadFile } from '@/hooks/useDownloadFile';
import { useApiFetcher } from '@/hooks/useRequest';

export interface OfficeMail {
  host: string;
  port: number;
  secure: boolean;
  username?: string;
  fromAddress: string;
  fromName: string;
}

export interface OfficeOverview {
  addresses: string[];
  backups: { name: string; size: number; createdAt: string }[];
  backupFolder: string;
  backupError: string | null;
  isBackingUp: boolean;
  mail: (OfficeMail & { hasPassword: boolean }) | null;
  waitingEmails: number;
  invites: { email: string; link: string }[];
}

const KEY = ['OFFICE'];

/** The state of the office computer. */
export function useOffice() {
  const fetcher = useApiFetcher({ enableCamelCaseTransform: true });

  return useQuery({
    queryKey: KEY,
    queryFn: async () => {
      const { data } = await fetcher.path('/api/office').method('get').create()(
        {} as never,
      );
      return data as unknown as OfficeOverview;
    },
    retry: false,
    // Follows a backup until it is ready.
    refetchInterval: ({ state }) => (state.data?.isBackingUp ? 2000 : false),
  });
}

export function useStartBackup() {
  const fetcher = useApiFetcher();
  const client = useQueryClient();

  return useMutation({
    mutationFn: () =>
      fetcher.path('/api/office/backups').method('post').create()({} as never),
    onSuccess: () => client.invalidateQueries({ queryKey: KEY }),
  });
}

export function useDownloadBackup() {
  const token = useAuthToken();
  const organizationId = useAuthOrganizationId();

  return useMutation({
    mutationFn: async (name: string) => {
      const response = await fetch(`/api/office/backups/${name}`, {
        headers: {
          Authorization: `Bearer ${token}`,
          'organization-id': organizationId ?? '',
        },
      });
      if (!response.ok) throw new Error(response.statusText);
      downloadFile(await response.blob(), name, 'application/gzip');
    },
  });
}

export function useSaveOfficeMail() {
  const fetcher = useApiFetcher();

  return useMutation({
    mutationFn: (mail: OfficeMail & { password?: string }) =>
      fetcher.path('/api/office/mail').method('put').create()(mail as never),
  });
}
