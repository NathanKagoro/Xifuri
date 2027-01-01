import { Classes, Tag } from '@blueprintjs/core';
import clsx from 'classnames';
import { Group } from '@/components';
import { tx } from '@/lang/locale';

export const useBrandingTemplatesColumns = () => {
  return [
    {
      Header: tx('Template Name'),
      accessor: (row: any) => (
        <Group spacing={10}>
          {row.templateName} {row.default && <Tag round>{tx('Default')}</Tag>}
        </Group>
      ),
      width: 65,
      clickable: true,
    },
    {
      Header: tx('Created At'),
      accessor: 'createdAtFormatted',
      width: 35,
      className: clsx(Classes.TEXT_MUTED),
      clickable: true,
    },
  ];
};
