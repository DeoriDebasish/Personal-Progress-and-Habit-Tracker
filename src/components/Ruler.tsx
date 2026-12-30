import {type CSSProperties, type KeyboardEvent, type PointerEvent, useRef} from 'react';
import {formatNumber} from '../data/days';

interface RulerProps {
  /** Says what it sets, for screen readers. */
  label: string;
  value: number;
  min: number;
  max: number;
  /** What one line on the ruler is worth. */
  step?: number;
  onChange: (value: number) => void;
  /** The field above it already does the same with the keyboard. */
  isDecoration?: boolean;
}

const PITCH = 9;
const LABELS = [-3, -2, -1, 0, 1, 2, 3];

/** A strip of tape measure. Drag it, or use the arrow keys, and the value in the middle follows. */
export function Ruler({label, value, min, max, step = 1, onChange, isDecoration}: RulerProps) {
  const drag = useRef<{x: number; value: number} | null>(null);
  const set = (next: number) => {
    const rounded = Math.min(max, Math.max(min, Math.round(next / step) * step));
    // Steps such as 0.1 would leave long tails behind.
    onChange(Number(rounded.toFixed(2)));
  };

  function down(event: PointerEvent<HTMLDivElement>): void {
    if (event.button) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    drag.current = {x: event.clientX, value};
  }
  function move(event: PointerEvent): void {
    if (drag.current) set(drag.current.value - ((event.clientX - drag.current.x) / PITCH) * step);
  }
  function key(event: KeyboardEvent): void {
    const by = {ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1, PageUp: 10, PageDown: -10}[event.key];
    if (by) set(value + by * step);
    else if (event.key === 'Home') set(min);
    else if (event.key === 'End') set(max);
    else return;
    event.preventDefault();
  }

  const lines = value / step;
  const near = Math.round(lines / 10) * 10;

  return (
    <div
      className="ruler"
      {...(isDecoration
        ? {'aria-hidden': true}
        : {role: 'slider', tabIndex: 0, 'aria-label': label, 'aria-valuenow': value, 'aria-valuemin': min, 'aria-valuemax': max})}
      onPointerDown={down}
      onPointerMove={move}
      onPointerUp={() => (drag.current = null)}
      onPointerCancel={() => (drag.current = null)}
      onKeyDown={isDecoration ? undefined : key}
      style={{'--at': `${-lines * PITCH}px`, '--pitch': `${PITCH}px`} as CSSProperties}>
      <span className="ruler-tape" />
      {LABELS.map(offset => {
        const line = near + offset * 10;
        const worth = Number((line * step).toFixed(2));
        if (worth < min - step * 0.5 || worth > max) return null;
        return (
          <span key={line} className="ruler-label" style={{translate: `calc(${(line - lines) * PITCH}px - 50%) 0`}}>
            {formatNumber(worth)}
          </span>
        );
      })}
      <span className="ruler-needle" />
    </div>
  );
}
