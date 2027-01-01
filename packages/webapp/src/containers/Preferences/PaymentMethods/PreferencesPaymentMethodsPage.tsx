import { Classes, Text } from '@blueprintjs/core';
import React, { useEffect } from 'react';
import intl from 'react-intl-universal';
import styled from 'styled-components';
import { StripePreSetupDialog } from './dialogs/StripePreSetupDialog/StripePreSetupDialog';
import { StripeIntegrationEditDrawer } from './drawers/StripeIntegrationEditDrawer';
import { PaymentMethodsBoot } from './PreferencesPaymentMethodsBoot';
import { StripePaymentMethod } from './StripePaymentMethod';
import { Box, Stack } from '@/components';
import { DialogsName } from '@/constants/dialogs';
import { DRAWERS } from '@/constants/drawers';
import { PaymentGatewaysSettings } from '@/containers/MobilePayments/PaymentGatewaysSettings';
import { useChangePreferencesPageTitle } from '@/hooks/state';
import { tx } from '@/lang/locale';

/**
 * Payment methods page.
 */
export function PreferencesPaymentMethodsPage() {
  const changePageTitle = useChangePreferencesPageTitle();

  useEffect(() => {
    changePageTitle(tx('Payment Methods'));
  }, [changePageTitle]);

  return (
    <PaymentMethodsRoot>
      <PaymentMethodsBoot>
        <Text className={Classes.TEXT_MUTED} style={{ marginBottom: 20 }}>
          {intl.get('tz_payments.settings_intro')}
        </Text>

        <Stack>
          <PaymentGatewaysSettings />
          <StripePaymentMethod />
        </Stack>

        <StripePreSetupDialog dialogName={DialogsName.StripeSetup} />
        <StripeIntegrationEditDrawer
          name={DRAWERS.STRIPE_PAYMENT_INTEGRATION_EDIT}
        />
      </PaymentMethodsBoot>
    </PaymentMethodsRoot>
  );
}

const PaymentMethodsRoot = styled(Box)`
  witdth: 100%;
  max-width: 700px;
  margin: 20px;
`;
