import { Position } from '@blueprintjs/core';
import * as FF from 'fp-ts/function';
import React, { lazy } from 'react';
import { Drawer, DrawerHeaderContent, DrawerSuspense } from '@/components';
import { DRAWERS } from '@/constants/drawers';
import { withDrawers, WithDrawersProps } from '@/containers/Drawer/withDrawers';
import { tx } from '@/lang/locale';

const ChangeSubscriptionPlanContent = lazy(() =>
  import('./ChangeSubscriptionPlanContent').then((m) => ({
    default: m.ChangeSubscriptionPlanContent,
  })),
);

interface ChangeSubscriptionPlanDrawerProps extends WithDrawersProps {
  name: string;
}

/**
 * Account drawer.
 */
function ChangeSubscriptionPlanDrawerInner({
  name,
  // #withDrawer
  isOpen,
}: ChangeSubscriptionPlanDrawerProps) {
  return (
    <Drawer
      isOpen={isOpen}
      name={name}
      size={'calc(100% - 5px)'}
      position={Position.BOTTOM}
    >
      <DrawerSuspense>
        <DrawerHeaderContent
          name={DRAWERS.CHANGE_SUBSCARIPTION_PLAN}
          title={tx('Change Subscription Plan')}
        />
        <ChangeSubscriptionPlanContent />
      </DrawerSuspense>
    </Drawer>
  );
}

export const ChangeSubscriptionPlanDrawer = FF.pipe(
  ChangeSubscriptionPlanDrawerInner,
  withDrawers(),
);
