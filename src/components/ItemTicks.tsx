import type {Day} from '../data/types';

/** A strip of ruler with one line per lesson or task. A line grows tall once it is done. The count beside it says the same in words. */
export function ItemTicks({items}: {items: {id: string; doneOn: Day | null}[]}) {
  return (
    <span className="ticks" aria-hidden>
      {items.map(({id, doneOn}) => (
        <span key={id} data-done={doneOn !== null || undefined} />
      ))}
    </span>
  );
}
