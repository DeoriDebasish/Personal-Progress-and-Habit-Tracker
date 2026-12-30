import type {CSSProperties} from 'react';

/** The line under a headline: drawn as far as you are, and dotted from there on. */
export function DayLine({done, left}: {done: number; left: number}) {
  return <div className="day-line" aria-hidden style={{'--done': done, '--all': Math.max(1, done + left)} as CSSProperties} />;
}
