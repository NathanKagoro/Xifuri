import { useMemo } from 'react';
import styled from 'styled-components';
import { useAccountTransactionsContext } from './AccountTransactionsProvider';
import { ContentTabs } from '@/components/ContentTabs/ContentTabs';
import { tx } from '@/lang/locale';

const AccountContentTabs = styled(ContentTabs)`
  margin: 15px 15px 0 15px;
`;

export function AccountTransactionsFilterTabs() {
  const { filterTab, setFilterTab, bankAccountMetaSummary } =
    useAccountTransactionsContext();

  const handleChange = (value: string) => {
    setFilterTab(value);
  };

  // Detarmines whether show the uncategorized transactions tab.
  const hasUncategorizedTransx = useMemo(
    () =>
      (bankAccountMetaSummary?.totalUncategorizedTransactions ?? 0) > 0 ||
      (bankAccountMetaSummary?.totalExcludedTransactions ?? 0) > 0 ||
      (bankAccountMetaSummary?.totalPendingTransactions ?? 0) > 0,
    [bankAccountMetaSummary],
  );

  return (
    <AccountContentTabs value={filterTab} onChange={handleChange}>
      <ContentTabs.Tab
        id={'dashboard'}
        title={tx('Dashboard')}
        description={tx('Account Summary')}
      />
      {hasUncategorizedTransx && (
        <ContentTabs.Tab
          id={'uncategorized'}
          title={
            <>
              <span style={{ color: 'var(--color-danger)' }}>
                {bankAccountMetaSummary?.totalUncategorizedTransactions ?? 0}
              </span>{' '}
              {tx('Uncategorized Transactions')}
            </>
          }
          description={tx('For Bank Statement')}
        />
      )}
      <ContentTabs.Tab
        id="all"
        title={tx('All Transactions')}
        description={tx('In Damana Accounting')}
      />
    </AccountContentTabs>
  );
}
