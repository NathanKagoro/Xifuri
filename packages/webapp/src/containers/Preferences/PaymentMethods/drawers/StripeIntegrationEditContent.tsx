import { Classes } from '@blueprintjs/core';
import React from 'react';
import { StripeIntegrationEditBoot } from './StripeIntegrationEditBoot';
import { StripeIntegrationEditForm } from './StripeIntegrationEditForm';
import {
  StripeIntegrationEditFormContent,
  StripeIntegrationEditFormFooter,
} from './StripeIntegrationEditFormContent';
import { DrawerBody, DrawerHeaderContent } from '@/components';
import { tx } from '@/lang/locale';

export function StripeIntegrationEditContent() {
  return (
    <>
      <DrawerHeaderContent title={tx('Edit Stripe Integration')} />

      <StripeIntegrationEditBoot>
        <StripeIntegrationEditForm>
          <DrawerBody>
            <StripeIntegrationEditFormContent />
          </DrawerBody>

          <div className={Classes.DRAWER_FOOTER}>
            <StripeIntegrationEditFormFooter />
          </div>
        </StripeIntegrationEditForm>
      </StripeIntegrationEditBoot>
    </>
  );
}
