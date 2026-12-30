import {type RefObject, useEffect, useRef} from 'react';
import {isCalm} from '../isCalm';

interface GiantProps {
  /** Bold and light lines take turns. */
  lines: string[];
  /** The first line only is bold, and the second one is small and light. */
  isTitle?: boolean;
}

const REACH = 150;

/** Letters near the pointer trade weight: the light ones grow heavy and the heavy ones grow light. */
export function useReach(ref: RefObject<HTMLElement | null>): void {
  useEffect(() => {
    if (isCalm() || !window.matchMedia('(hover: hover)').matches) return;
    let frame = 0;
    let pointer = {x: -9999, y: -9999};
    const update = () => {
      frame = 0;
      for (const letter of ref.current?.querySelectorAll<HTMLElement>('.letter') ?? []) {
        const {left, top, width, height} = letter.getBoundingClientRect();
        const distance = Math.hypot(pointer.x - left - width / 2, (pointer.y - top - height / 2) * 0.9);
        letter.style.setProperty('--near', String(Math.max(0, 1 - distance / REACH).toFixed(2)));
      }
    };
    const move = ({clientX, clientY}: PointerEvent) => {
      pointer = {x: clientX, y: clientY};
      frame ||= requestAnimationFrame(update);
    };
    window.addEventListener('pointermove', move, {passive: true});
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('pointermove', move);
    };
  }, [ref]);
}

/** The headline of a page. Digits roll when they change. */
export function Giant({lines, isTitle}: GiantProps) {
  const ref = useRef<HTMLHeadingElement>(null);
  useReach(ref);

  return (
    <h1 ref={ref} className="giant" data-title={isTitle || undefined} aria-label={lines.join(' ')}>
      {lines.map((line, index) => (
        <span key={index} className="giant-line" aria-hidden style={{animationDelay: `${120 + index * 90}ms`}}>
          {line.split(' ').map((word, at) => (
            <span key={at} className="giant-word" data-small={word === 'of' || undefined}>
              {[...word].map((letter, place) =>
                /\d/.test(letter) ? (
                  <Digit key={`${word.length - place}`} value={Number(letter)} />
                ) : (
                  <span key={place} className="letter">
                    {letter}
                  </span>
                ),
              )}
            </span>
          ))}
        </span>
      ))}
    </h1>
  );
}

/** A wheel with ten digits that turns to the right one. */
export function Digit({value}: {value: number}) {
  return (
    <span className="digit">
      <span className="digit-wheel" style={{translate: `0 ${-value * 10}%`}}>
        {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map(digit => (
          <span key={digit}>{digit}</span>
        ))}
      </span>
      <span className="digit-width">{value}</span>
    </span>
  );
}
