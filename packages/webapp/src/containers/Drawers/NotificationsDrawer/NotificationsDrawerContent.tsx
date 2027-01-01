// @ts-nocheck
import {
  Button,
  NonIdealState,
  Spinner,
  Intent,
  Tab,
  Tabs,
} from '@blueprintjs/core';
import React, { useState } from 'react';
import { NotificationItem } from './NotificationItem';
import styles from './NotificationsDrawer.module.scss';
import {
  useNotifications,
  useMarkNotificationAsRead,
  useMarkAllNotificationsAsRead,
  useDeleteNotification,
  Notification,
} from '@/hooks/query/notifications';
import { tx } from '@/lang/locale';

/**
 * Notifications drawer content.
 */
export default function NotificationsDrawerContent() {
  const [activeTab, setActiveTab] = useState('all');
  const unreadOnly = activeTab === 'unread';

  const { data, isLoading, error } = useNotifications({ unreadOnly });
  const markAsRead = useMarkNotificationAsRead();
  const markAllAsRead = useMarkAllNotificationsAsRead();
  const deleteNotification = useDeleteNotification();

  const notifications = data?.notifications || [];
  const unreadCount = data?.unreadCount || 0;

  const handleNotificationClick = (notification: Notification) => {
    if (!notification.readAt) {
      markAsRead.mutate(notification.id);
    }
  };

  const handleMarkAllAsRead = () => {
    markAllAsRead.mutate();
  };

  const handleDelete = (notificationId: number) => {
    deleteNotification.mutate(notificationId);
  };

  if (isLoading) {
    return (
      <div className={styles.loadingContainer}>
        <Spinner />
      </div>
    );
  }

  if (error) {
    return (
      <NonIdealState
        icon="error"
        title={tx('Error loading notifications')}
        description={error.message || tx('Something went wrong')}
      />
    );
  }

  return (
    <div className={styles.container}>
      <div className={styles.toolbar}>
        <Tabs
          selectedTabId={activeTab}
          onChange={(tabId) => setActiveTab(tabId)}
        >
          <Tab id="all" title={`${tx('All')} (${data?.total || 0})`} />
          <Tab id="unread" title={`${tx('Unread')} (${unreadCount})`} />
        </Tabs>
        {unreadCount > 0 && (
          <Button
            minimal
            small
            intent={Intent.PRIMARY}
            onClick={handleMarkAllAsRead}
            loading={markAllAsRead.isPending}
          >
            {tx('Mark all as read')}
          </Button>
        )}
      </div>

      <div className={styles.notificationsList}>
        {notifications.length === 0 ? (
          <NonIdealState
            icon="notifications"
            title={tx('No notifications')}
            description={
              unreadOnly
                ? tx("You don't have any unread notifications.")
                : tx("You don't have any notifications yet.")
            }
          />
        ) : (
          notifications.map((notification) => (
            <NotificationItem
              key={notification.id}
              notification={notification}
              onClick={handleNotificationClick}
              onDelete={handleDelete}
            />
          ))
        )}
      </div>
    </div>
  );
}
