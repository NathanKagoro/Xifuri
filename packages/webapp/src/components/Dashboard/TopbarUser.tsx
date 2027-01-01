import {
  Alert,
  Menu,
  MenuItem,
  MenuDivider,
  Button,
  Popover,
  Position,
} from '@blueprintjs/core';
import * as FF from 'fp-ts/function';
import { useState } from 'react';
import intl from 'react-intl-universal';
import { useHistory } from 'react-router-dom';
import type { WithDialogActionsProps } from '@/containers/Dialog/withDialogActions';
import { FormattedMessage as T } from '@/components';
import { withDialogActions } from '@/containers/Dialog/withDialogActions';
import { useAuthenticatedAccount } from '@/hooks/query';
import {
  useAuthActions,
  useAuthOrganizationId,
  useAuthUserId,
} from '@/hooks/state';
import { useIsOnline } from '@/offline/connection';
import { useOfflineInvoices } from '@/offline/outbox';
import { firstLettersArgs } from '@/utils';

/**
 * Dashboard topbar user.
 */
function DashboardTopbarUser({
  // #withDialogActions
  openDialog,
}: Pick<WithDialogActionsProps, 'openDialog'>) {
  const history = useHistory();
  const { setLogout } = useAuthActions();

  // Retrieve authenticated user information.
  const { data: user } = useAuthenticatedAccount();
  const organizationId = useAuthOrganizationId();

  const isOnline = useIsOnline();
  const unsent = useOfflineInvoices(useAuthUserId()).length;
  const [isAsking, setIsAsking] = useState(false);

  const onClickLogout = () => {
    if (isOnline && unsent === 0) setLogout();
    else setIsAsking(true);
  };

  const onKeyboardShortcut = () => {
    openDialog('keyboard-shortcuts');
  };

  return (
    <>
      <Popover
        content={
          <Menu className={'menu--logged-user-dropdown'}>
            <MenuItem
              multiline={true}
              className={'menu-item--profile'}
              text={
                <div>
                  <div className="person">
                    {user.firstName} {user.lastName}
                  </div>
                  <div className="org">
                    <T id="organization_id" />: {organizationId}
                  </div>
                </div>
              }
            />
            <MenuDivider />
            <MenuItem
              text={<T id={'keyboard_shortcuts'} />}
              onClick={onKeyboardShortcut}
            />
            <MenuItem
              text={<T id={'preferences'} />}
              onClick={() => history.push('/preferences')}
            />
            <MenuItem text={<T id={'logout'} />} onClick={onClickLogout} />
          </Menu>
        }
        position={Position.BOTTOM}
      >
        <Button>
          <div className="user-text">
            {firstLettersArgs(user.firstName, user.lastName)}
          </div>
        </Button>
      </Popover>
      <Alert
        isOpen={isAsking}
        confirmButtonText={intl.get('logout')}
        cancelButtonText={intl.get('cancel')}
        onCancel={() => setIsAsking(false)}
        onConfirm={() => setLogout()}
      >
        {!isOnline && <p>{intl.get('offline.sign_out_offline')}</p>}
        {unsent > 0 && <p>{intl.get('offline.sign_out', { count: unsent })}</p>}
      </Alert>
    </>
  );
}
export default FF.pipe(DashboardTopbarUser, withDialogActions);
