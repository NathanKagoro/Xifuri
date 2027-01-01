import {
  Button,
  Card,
  Elevation,
  Icon,
  Intent,
  ProgressBar,
} from '@blueprintjs/core';
import React, { useEffect, useRef } from 'react';
import intl from 'react-intl-universal';
import { useHistory, useLocation } from 'react-router-dom';
import { LESSONS, type TutorialLesson, type TutorialStep } from './lessons';
import styles from './Tutorial.module.scss';
import { useTutorial } from './tutorialStore';
import { useDashboardMeta } from '@/hooks/query';
import { useAbilitiesFilter } from '@/hooks/utils/useAbilityContext';

const RING_SPACE = 6;

/** The lessons that this user can do. */
function useLessons(): TutorialLesson[] {
  const filterByAbility = useAbilitiesFilter();
  const { data: meta } = useDashboardMeta();
  const isOffice = (meta as { isOfficeInstall?: boolean })?.isOfficeInstall;

  return filterByAbility(LESSONS).map((lesson) => ({
    ...lesson,
    steps: [...lesson.steps, ...(isOffice ? (lesson.officeSteps ?? []) : [])],
  }));
}

/** The tutorial mode. It points at the real screens, which keep working. */
export function Tutorial() {
  const { progress } = useTutorial();
  const lessons = useLessons();

  if (!progress.isOpen) return null;

  const lesson = lessons.find(({ id }) => id === progress.lesson);
  return lesson ? (
    <LessonCard
      // Starts over for each step, so nothing of the one before is left.
      key={`${lesson.id}.${progress.step}`}
      lesson={lesson}
      lessons={lessons}
    />
  ) : (
    <LessonList lessons={lessons} />
  );
}

interface FrameProps {
  title: string;
  children: React.ReactNode;
  cardRef?: React.Ref<HTMLDivElement>;
}

function Frame({ title, children, cardRef }: FrameProps) {
  const { setProgress } = useTutorial();

  return (
    <div
      ref={cardRef}
      className={styles.frame}
      role="region"
      aria-label={intl.get('tutorial.title')}
      // A click here must not close the drawer or menu that it is about.
      onMouseDown={(event) => event.stopPropagation()}
    >
      <Card elevation={Elevation.FOUR} className={styles.card}>
        <div className={styles.head}>
          <h3>{title}</h3>
          <Button
            minimal
            small
            icon="cross"
            aria-label={intl.get('tutorial.close')}
            onClick={() => setProgress({ isOpen: false })}
          />
        </div>
        {children}
      </Card>
    </div>
  );
}

function LessonList({ lessons }: { lessons: TutorialLesson[] }) {
  const history = useHistory();
  const { progress, setProgress } = useTutorial();
  const next = lessons.find(({ id }) => !progress.done.includes(id));

  const start = (lesson: TutorialLesson) => {
    setProgress({ lesson: lesson.id, step: 0 });
    if (lesson.steps[0].path) history.push(lesson.steps[0].path);
  };

  return (
    <Frame title={intl.get('tutorial.title')}>
      <p>{intl.get(next ? 'tutorial.intro' : 'tutorial.all_done')}</p>
      <ol className={styles.list}>
        {lessons.map((lesson) => {
          const isDone = progress.done.includes(lesson.id);
          return (
            <li key={lesson.id}>
              <Button
                fill
                minimal={lesson !== next}
                intent={lesson === next ? Intent.PRIMARY : Intent.NONE}
                alignText="left"
                icon={
                  <Icon
                    icon={isDone ? 'tick-circle' : 'circle'}
                    intent={isDone ? Intent.SUCCESS : undefined}
                    title={isDone ? intl.get('tutorial.done') : false}
                  />
                }
                text={intl.get(`tutorial.${lesson.id}.title`)}
                onClick={() => start(lesson)}
              />
            </li>
          );
        })}
      </ol>
    </Frame>
  );
}

interface LessonCardProps {
  lesson: TutorialLesson;
  lessons: TutorialLesson[];
}

function LessonCard({ lesson, lessons }: LessonCardProps) {
  const history = useHistory();
  const { pathname } = useLocation();
  const { progress, setProgress } = useTutorial();
  const ringRef = useRef<HTMLDivElement>(null);
  const cardRef = useRef<HTMLDivElement>(null);

  const number = Math.min(progress.step, lesson.steps.length - 1);
  const step = lesson.steps[number];
  const isLast = number === lesson.steps.length - 1;

  const goTo = (index: number) => {
    setProgress({ step: index });
    const { path } = lesson.steps[index];
    if (path && path !== window.location.pathname) history.push(path);
  };

  const finish = () =>
    setProgress({
      lesson: null,
      step: 0,
      done: [...new Set([...progress.done, lesson.id])],
    });

  const goNext = () => (isLast ? finish() : goTo(number + 1));

  useGuide({ step, ringRef, cardRef, onDone: goNext });

  // The page where this step happens, also for the steps that follow on it.
  const page = lesson.steps
    .slice(0, number + 1)
    .reverse()
    .find(({ path }) => path)?.path;
  const isElsewhere = !!page && !pathname.startsWith(page);

  return (
    <>
      <div ref={ringRef} className={styles.ring} aria-hidden />
      <Frame title={intl.get(`tutorial.${lesson.id}.title`)} cardRef={cardRef}>
        <ProgressBar
          value={(number + 1) / lesson.steps.length}
          intent={Intent.PRIMARY}
          stripes={false}
          animate={false}
        />
        <p className={styles.text} aria-live="polite">
          {intl.get(`tutorial.${lesson.id}.${step.id}`, step.labels?.() ?? {})}
        </p>
        {isElsewhere && (
          <Button
            className={styles.back}
            icon="arrow-left"
            text={intl.get('tutorial.take_me')}
            onClick={() => history.push(page)}
          />
        )}
        <div className={styles.foot}>
          <Button
            minimal
            text={intl.get('tutorial.lessons')}
            onClick={() => setProgress({ lesson: null, step: 0 })}
          />
          <span className={styles.space} />
          {number > 0 && (
            <Button
              text={intl.get('tutorial.back')}
              onClick={() => goTo(number - 1)}
            />
          )}
          <Button
            intent={step.until ? Intent.NONE : Intent.PRIMARY}
            text={intl.get(
              isLast
                ? 'tutorial.finish'
                : step.until
                  ? 'tutorial.skip'
                  : 'tutorial.next',
            )}
            onClick={goNext}
          />
        </div>
      </Frame>
    </>
  );
}

interface GuideOptions {
  step: TutorialStep;
  ringRef: React.RefObject<HTMLDivElement>;
  cardRef: React.RefObject<HTMLDivElement>;
  onDone: () => void;
}

/**
 * Keeps the ring around the target, the card out of its way, and notices when
 * the user did the step.
 */
function useGuide({ step, ringRef, cardRef, onDone }: GuideOptions) {
  const onDoneRef = useRef(onDone);
  onDoneRef.current = onDone;

  useEffect(() => {
    let frame = 0;
    let hasScrolled = false;
    let wasUndone = false;

    const update = () => {
      // Only counts when it was not so already, such as on the way back.
      const isDone = step.until?.() ?? false;
      if (isDone && wasUndone) {
        onDoneRef.current();
        return;
      }
      wasUndone = wasUndone || !isDone;

      const ring = ringRef.current;
      const card = cardRef.current;
      const target = step.target?.();
      if (ring && card) {
        const box = target?.getBoundingClientRect();
        const isShown = !!box && box.width > 0;
        ring.style.display = isShown ? 'block' : 'none';

        if (isShown) {
          if (!hasScrolled) {
            hasScrolled = true;
            target?.scrollIntoView({ block: 'center', inline: 'nearest' });
          }
          ring.style.top = `${box.top - RING_SPACE}px`;
          ring.style.left = `${box.left - RING_SPACE}px`;
          ring.style.width = `${box.width + RING_SPACE * 2}px`;
          ring.style.height = `${box.height + RING_SPACE * 2}px`;
        }
        // Another corner when the card would cover what it is about.
        const isCovered =
          isShown &&
          box.right > window.innerWidth - card.offsetWidth - 40 &&
          box.bottom > window.innerHeight - card.offsetHeight - 40;
        card.dataset.side = isCovered ? 'left' : 'right';
      }
      frame = requestAnimationFrame(update);
    };
    frame = requestAnimationFrame(update);
    return () => cancelAnimationFrame(frame);
  }, [step, ringRef, cardRef]);
}
