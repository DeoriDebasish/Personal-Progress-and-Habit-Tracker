import {useSyncExternalStore} from 'react';
import {flushSync} from 'react-dom';
import {isCalm} from './isCalm';

export const pageNames = ['today', 'progress', 'habits', 'study', 'fitness', 'projects', 'books', 'pomodoro'] as const;
export type PageName = (typeof pageNames)[number];

export const pageLabels: Record<PageName, string> = {
  today: 'Today',
  progress: 'Progress',
  habits: 'Habits',
  study: 'Study',
  fitness: 'Fitness',
  projects: 'Projects',
  books: 'Books',
  pomodoro: 'Pomodoro',
};

export const linkTo = (page: PageName): string => `#/${page}`;

const inAddress = (): PageName => pageNames.find(page => window.location.hash === linkTo(page)) ?? 'today';
let current = inAddress();

function subscribe(onChange: () => void): () => void {
  function turn(): void {
    if (inAddress() === current) return;
    const show = () => {
      current = inAddress();
      onChange();
      window.scrollTo({top: 0, behavior: 'instant'});
    };
    if (!document.startViewTransition || isCalm()) return show();
    // The next sky sweeps in from the side it is on in the menu.
    const isForward = pageNames.indexOf(inAddress()) > pageNames.indexOf(current);
    const root = document.documentElement;
    root.dataset.turn = isForward ? 'forward' : 'back';
    void document.startViewTransition(() => flushSync(show)).finished.finally(() => delete root.dataset.turn);
  }
  window.addEventListener('hashchange', turn);
  return () => window.removeEventListener('hashchange', turn);
}

/** The page named in the address, so refresh and the back button work. */
export const usePage = (): PageName => useSyncExternalStore(subscribe, () => current);
