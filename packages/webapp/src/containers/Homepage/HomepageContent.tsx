import intl from 'react-intl-universal';
import { DashboardToolbar } from './DashboardToolbar';
import { DashboardWidgetGrid } from './DashboardWidgetGrid';
import styles from './HomepageContent.module.css';
import { TutorialInvite } from '@/containers/Tutorial/TutorialInvite';

export function HomepageContent() {
  return (
    <main className={styles.root} aria-label={intl.get('homepage.title')}>
      <TutorialInvite />
      <DashboardToolbar />
      <DashboardWidgetGrid />
    </main>
  );
}
