const query = window.matchMedia('(prefers-reduced-motion: reduce)');

/** True for people who asked their computer for less movement. */
export const isCalm = (): boolean => query.matches;
