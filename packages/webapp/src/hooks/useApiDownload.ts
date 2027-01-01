import { useMutation } from '@tanstack/react-query';
import { useAuthOrganizationId, useAuthToken } from './state/authentication';
import { downloadFile } from './useDownloadFile';
import { getCurrentLocale } from '@/lang/locale';

interface Download {
  path: string;
  name: string;
}

/** Downloads a file of the API that needs the user to be signed in. */
export function useApiDownload() {
  const token = useAuthToken();
  const organizationId = useAuthOrganizationId();

  return useMutation({
    mutationFn: async ({ path, name }: Download) => {
      const response = await fetch(`/api/${path}`, {
        headers: {
          Authorization: `Bearer ${token}`,
          'organization-id': organizationId ?? '',
          'Accept-Language': getCurrentLocale(),
        },
      });
      if (!response.ok) throw new Error(response.statusText);

      const file = await response.blob();
      downloadFile(file, name, file.type);
    },
  });
}
