import { Button, Classes, Intent } from '@blueprintjs/core';
import * as FF from 'fp-ts/function';
import { BrandingTemplateActionsBar } from './BrandingTemplatesActionsBar';
import { BrandingTemplatesBoot } from './BrandingTemplatesBoot';
import { BrandingTemplatesTable } from './BrandingTemplatesTable';
import type { WithDrawerActionsProps } from '@/containers/Drawer/withDrawerActions';
import { Box, Card, DrawerHeaderContent, Group } from '@/components';
import { DRAWERS } from '@/constants/drawers';
import { withDrawerActions } from '@/containers/Drawer/withDrawerActions';
import { tx } from '@/lang/locale';

export function BrandingTemplateContent() {
  return (
    <Box>
      <DrawerHeaderContent
        name={DRAWERS.BRANDING_TEMPLATES}
        title={tx('Branding Templates')}
      />
      <Box className={Classes.DRAWER_BODY}>
        <BrandingTemplatesBoot>
          <BrandingTemplateActionsBar />

          <Card style={{ padding: 0 }}>
            <BrandingTemplatesTable />
          </Card>
        </BrandingTemplatesBoot>
      </Box>
    </Box>
  );
}

const BrandingTemplateHeader = FF.pipe(
  ({ openDrawer }: WithDrawerActionsProps) => {
    const handleCreateBtnClick = () => {
      openDrawer(DRAWERS.INVOICE_CUSTOMIZE);
    };
    return (
      <Group>
        <Button intent={Intent.PRIMARY} onClick={handleCreateBtnClick}>
          {tx('Create Invoice Branding')}
        </Button>
      </Group>
    );
  },
  withDrawerActions,
);

BrandingTemplateHeader.displayName = 'BrandingTemplateHeader';
