import type {CSSProperties} from 'react';

/** Large words that fill with ink one by one as you scroll past. */
export function Statement({children}: {children: string}) {
  const words = children.split(' ');
  return (
    <p className="statement">
      {words.map((word, index) => (
        <span key={index} style={{'--share': index / words.length} as CSSProperties}>
          {word}{' '}
        </span>
      ))}
    </p>
  );
}
