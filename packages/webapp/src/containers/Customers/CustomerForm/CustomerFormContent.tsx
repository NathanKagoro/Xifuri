import { Tab } from '@blueprintjs/core';
import { Tabs } from '@blueprintjs/core';
import { css } from '@emotion/css';
import { useState } from 'react';
import { CustomerFloatingActions } from './CustomerFloatingActions';
import { CustomerFormSections } from './CustomerFormFields';
import { Card, Group } from '@/components';
import { tx } from '@/lang/locale';

export function CustomerFormContent() {
  const [selectedTabId, setSelectedTabId] = useState('primary');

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
          <Tab id={'financial'} title={tx('Financial')} />
          <Tab id={'billingAddress'} title={tx('Billing address')} />
          <Tab id={'shippingAddress'} title={tx('Shipping address')} />
          <Tab id={'notes'} title={tx('Notes')} />
        </Tabs>

        <CustomerFormSections />
      </Group>
      <CustomerFloatingActions />
    </Card>
  );
}
