import {useSyncExternalStore} from 'react';
import {toDay} from './days';
import type {Day} from './types';

const now = (): Day => toDay(new Date());

function subscribe(onChange: () => void): () => void {
  const timer = setInterval(onChange, 30_000);
  document.addEventListener('visibilitychange', onChange);
  return () => {
    clearInterval(timer);
    document.removeEventListener('visibilitychange', onChange);
  };
}

/** Today's date. It moves on by itself when a tab stays open past midnight. */
export const useToday = (): Day => useSyncExternalStore(subscribe, now);
