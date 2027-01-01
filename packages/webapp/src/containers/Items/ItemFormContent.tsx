import { Tab, Tabs } from '@blueprintjs/core';
import { css } from '@emotion/css';
import { useState } from 'react';
import { ItemFormSections } from './ItemFormFields';
import { ItemFormFloatingActions } from './ItemFormFloatingActions';
import { Card, Group } from '@/components';
import { tx } from '@/lang/locale';

export function ItemFormContent() {
  const [selectedTabId, setSelectedTabId] = useState<string>('primary');

  const handleTabChange = (tabId: string) => {
    const sectionId = String(tabId);
    setSelectedTabId(sectionId);

    const section = document.querySelector(`[data-section-id="${sectionId}"]`);
    if (section) {
      section.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  return (
    <Card
      className={css`
        padding-bottom: 0 !important;
      `}
    >
      <Group
        verticalAlign={'top'}
        alignItems={'flex-start'}
        flexWrap={'nowrap'}
      >
        <Tabs
          selectedTabId={selectedTabId}
          onChange={handleTabChange}
          className={css`
            position: sticky;
            top: 20px;
          `}
          vertical
        >
          <Tab id={'primary'} title={tx('Basic')} />
          <Tab id={'selling'} title={tx('Selling')} />
          <Tab id={'purchasing'} title={tx('Purchasing')} />
          <Tab id={'inventory'} title={tx('Inventory')} />
        </Tabs>

        <ItemFormSections />
      </Group>
      <ItemFormFloatingActions />
    </Card>
  );
}
