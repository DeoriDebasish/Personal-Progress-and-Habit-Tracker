import {useSyncExternalStore} from 'react';
import {flushSync} from 'react-dom';
import {isCalm} from './isCalm';

const KEY = 'progress-tracker-sky';
const system = window.matchMedia('(prefers-color-scheme: dark)');
const listeners = new Set<() => void>();

/** What you chose with the button. Without a choice, the computer decides. */
let choice = localStorage.getItem(KEY);

const isNight = (): boolean => (choice ? choice === 'night' : system.matches);

function apply(): void {
  document.documentElement.toggleAttribute('data-night', isNight());
  for (const listener of listeners) listener();
}
system.addEventListener('change', apply);
apply();

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** Night or day, everywhere in the app. */
export const useNight = (): boolean => useSyncExternalStore(subscribe, isNight);

export function toggleNight(): void {
  const next = !isNight();
  const show = () => {
    choice = next === system.matches ? null : next ? 'night' : 'day';
    if (choice) localStorage.setItem(KEY, choice);
    else localStorage.removeItem(KEY);
    apply();
  };
  if (!document.startViewTransition || isCalm()) return show();
  const root = document.documentElement;
  root.dataset.turn = 'sky';
  void document.startViewTransition(() => flushSync(show)).finished.finally(() => delete root.dataset.turn);
}
