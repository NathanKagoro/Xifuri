import { Button, Callout, Intent } from '@blueprintjs/core';
import React from 'react';
import intl from 'react-intl-universal';
import styles from './Tutorial.module.scss';
import { useTutorial } from './tutorialStore';

/** Tells new users about the tutorial, until they start or refuse it. */
export function TutorialInvite() {
  const { progress, openTutorial, setProgress } = useTutorial();

  if (!progress.isNew) return null;
  return (
    <Callout icon="learning" intent={Intent.PRIMARY} className={styles.invite}>
      <span>{intl.get('tutorial.invite')}</span>
      <Button
        intent={Intent.PRIMARY}
        text={intl.get('tutorial.start')}
        onClick={openTutorial}
      />
      <Button
        minimal
        text={intl.get('tutorial.no_thanks')}
        onClick={() => setProgress({ isNew: false })}
      />
    </Callout>
  );
}
