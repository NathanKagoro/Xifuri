// Query client config.
export const queryConfig = {
  defaultOptions: {
    // Asks even without internet, since the offline worker can answer.
    mutations: { networkMode: 'always' as const },
    queries: {
      networkMode: 'always' as const,
      refetchOnReconnect: true,
      refetchOnWindowFocus: true,
      staleTime: 30000,
    },
  },
};

// Keep a draft's available senders stable while editing and reload them on reopen.
export const mailDraftQueryOptions = {
  staleTime: Infinity,
  gcTime: 0,
};
