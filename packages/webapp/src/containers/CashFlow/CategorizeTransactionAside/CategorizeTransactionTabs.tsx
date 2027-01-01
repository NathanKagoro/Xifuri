import { Tab, Tabs } from '@blueprintjs/core';
import React from 'react';
import { CategorizeTransactionContent } from '../CategorizeTransaction/drawers/CategorizeTransactionDrawer/CategorizeTransactionContent';
import styles from './CategorizeTransactionTabs.module.scss';
import { MatchingBankTransaction } from './MatchingTransaction';
import { tx } from '@/lang/locale';

export function CategorizeTransactionTabs() {
  const defaultSelectedTabId = 'categorize';

  return (
    <Tabs
      large
      renderActiveTabPanelOnly
      defaultSelectedTabId={defaultSelectedTabId}
      className={styles.tabs}
    >
      <Tab
        id="categorize"
        title={tx('Categorize Transaction')}
        panel={<CategorizeTransactionContent />}
      />
      <Tab
        id="matching"
        title={tx('Matching Transaction')}
        panel={<MatchingBankTransaction />}
      />
    </Tabs>
  );
}
