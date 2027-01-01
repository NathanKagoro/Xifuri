import { useSyncExternalStore } from 'react';
import { useAuthOrganizationId, useAuthUserId } from '@/hooks/state';

export interface TutorialProgress {
  isOpen: boolean;
  /** The lesson on screen. Without one the list is shown. */
  lesson: string | null;
  step: number;
  done: string[];
  /** Whether the homepage still has to tell about it. */
  isNew: boolean;
}

const START: TutorialProgress = {
  isOpen: false,
  lesson: null,
  step: 0,
  done: [],
  isNew: true,
};

const cache = new Map<string, TutorialProgress>();
const listeners = new Set<() => void>();

function read(key: string): TutorialProgress {
  let progress = cache.get(key);
  if (!progress) {
    try {
      progress = { ...START, ...JSON.parse(localStorage.getItem(key) ?? '{}') };
    } catch {
      progress = START;
    }
    cache.set(key, progress as TutorialProgress);
  }
  return progress as TutorialProgress;
}

function write(key: string, change: Partial<TutorialProgress>) {
  const progress = { ...read(key), ...change };
  cache.set(key, progress);
  try {
    localStorage.setItem(key, JSON.stringify(progress));
  } catch {
    // Without storage it works until the page is closed.
  }
  listeners.forEach((listener) => listener());
}

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};

/** How far this user is with the tutorial, kept on this device. */
export function useTutorial() {
  const key = `tutorial:${useAuthUserId()}:${useAuthOrganizationId()}`;
  const progress = useSyncExternalStore(subscribe, () => read(key));

  return {
    progress,
    setProgress: (change: Partial<TutorialProgress>) => write(key, change),
    openTutorial: () =>
      write(key, { isOpen: true, isNew: false, lesson: null, step: 0 }),
  };
}
