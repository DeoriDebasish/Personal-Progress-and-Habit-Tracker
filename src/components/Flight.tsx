import {type KeyboardEvent, type PointerEvent, useEffect, useMemo, useRef, useState} from 'react';
import {dayInWords, type LoggedDay} from '../data/blocks';
import {count, formatDay, plural, relativeDay, weekdayOf} from '../data/days';
import {useData} from '../data/store';
import {isCalm} from '../isCalm';
import {usePilot} from '../sky/PaperPlanes';
import {Digit} from './Giant';
import {Note} from './Note';

/** How far one day is from the next, in pixels. */
const PITCH = 44;
const TOP = 46;
const FLOOR = 232;
const AXIS = 268;
const HEIGHT = 304;
/** Points drawn between two days, for a smooth line. */
const STEPS = 8;

/** The path passes through every day at the height of what was done then. */
function pathOf(days: LoggedDay[]) {
  const totals = days.map(({blocks}) => blocks.length);
  const most = Math.max(4, ...totals);
  const total = (index: number) => totals[Math.min(totals.length - 1, Math.max(0, index))];
  /** A curve through four neighbors, so the plane never turns a corner. */
  const heightAt = (at: number): number => {
    const index = Math.floor(at);
    const share = at - index;
    const [a, b, c, d] = [total(index - 1), total(index), total(index + 1), total(index + 2)];
    const value = b + 0.5 * share * (c - a + share * (2 * a - 5 * b + 4 * c - d + share * (3 * (b - c) + d - a)));
    return FLOOR - (Math.max(-0.2, value) / most) * (FLOOR - TOP);
  };
  const points = Array.from({length: (days.length - 1) * STEPS + 1}, (_, step) => {
    const at = step / STEPS;
    return `${(at * PITCH).toFixed(1)} ${heightAt(at).toFixed(1)}`;
  });
  return {heightAt, line: `M${points.join('L')}`};
}

/** All your days as one flight. Scroll it, drag it or use the arrow keys, and the plane goes there. */
export function Flight({days, today}: {days: LoggedDay[]; today: string}) {
  const data = useData();
  const strip = useRef<HTMLDivElement>(null);
  const plane = useRef<HTMLSpanElement>(null);
  const flown = useRef<SVGRectElement>(null);
  const drag = useRef<{x: number; from: number; speed: number; last: number} | null>(null);
  const glide = useRef(0);
  const rest = useRef(0);
  const before = useRef(0);
  const [at, setAt] = useState(days.length - 1);
  const [hasFlown, setHasFlown] = useState(false);
  const {heightAt, line} = useMemo(() => pathOf(days), [days]);
  const end = days.length - 1;
  usePilot(plane);

  const months = days.reduce<{name: string; index: number}[]>((list, {day}, index) => {
    const name = formatDay(day, 'month');
    return list.at(-1)?.name === name ? list : [...list, {name, index}];
  }, []);
  const month = months.findLast(({index}) => index <= at);

  function follow(): void {
    const {scrollLeft} = strip.current!;
    const here = Math.min(end, Math.max(0, scrollLeft / PITCH));
    const steep = (heightAt(Math.max(0, here - 0.15)) - heightAt(Math.min(end, here + 0.15))) / (0.3 * PITCH);
    plane.current!.style.setProperty('--y', `${heightAt(here)}px`);
    plane.current!.dataset.angle = String(Math.round((Math.atan(steep) * 180) / Math.PI));
    flown.current!.setAttribute('width', String(here * PITCH + 1));
    // The nose points where it goes, and home again once it is still.
    if (Math.abs(scrollLeft - before.current) > 2) plane.current!.dataset.way = scrollLeft < before.current ? '-1' : '1';
    before.current = scrollLeft;
    clearTimeout(rest.current);
    rest.current = window.setTimeout(() => (plane.current!.dataset.way = '1'), 450);
    setAt(Math.round(here));
  }

  function flyTo(index: number, duration = 900): void {
    cancelAnimationFrame(glide.current);
    const from = strip.current!.scrollLeft;
    const to = Math.min(end, Math.max(0, index)) * PITCH;
    if (isCalm()) {
      strip.current!.scrollLeft = to;
      return;
    }
    const start = performance.now();
    const step = (now: number) => {
      const share = Math.min(1, (now - start) / duration);
      strip.current!.scrollLeft = from + (to - from) * (1 - (1 - share) ** 3);
      if (share < 1) glide.current = requestAnimationFrame(step);
    };
    glide.current = requestAnimationFrame(step);
  }

  // It comes in over the last few weeks and stops today.
  useEffect(() => {
    const {current} = strip;
    current!.scrollLeft = (isCalm() ? end : Math.max(0, end - 24)) * PITCH;
    before.current = current!.scrollLeft;
    follow();
    const timer = setTimeout(() => flyTo(end, 2600), 500);
    return () => {
      clearTimeout(timer);
      clearTimeout(rest.current);
      cancelAnimationFrame(glide.current);
    };
    // Only when the page opens. A tick on another page starts it anew anyway.
  }, []);

  function down(event: PointerEvent<HTMLDivElement>): void {
    cancelAnimationFrame(glide.current);
    setHasFlown(true);
    // Fingers and pens scroll it by themselves.
    if (event.pointerType !== 'mouse' || event.button) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    drag.current = {x: event.clientX, from: strip.current!.scrollLeft, speed: 0, last: event.clientX};
  }
  function move(event: PointerEvent): void {
    if (!drag.current) return;
    drag.current.speed = drag.current.speed * 0.7 + (event.clientX - drag.current.last) * 0.3;
    drag.current.last = event.clientX;
    strip.current!.scrollLeft = drag.current.from - (event.clientX - drag.current.x);
  }
  function up(): void {
    if (!drag.current) return;
    // A push keeps it going, and it always lands on a day.
    const push = strip.current!.scrollLeft - drag.current.speed * 14;
    drag.current = null;
    flyTo(Math.round(push / PITCH), 900);
  }
  function key(event: KeyboardEvent): void {
    const by = {ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1, PageUp: 7, PageDown: -7, Home: -end, End: end}[event.key];
    if (!by) return;
    event.preventDefault();
    setHasFlown(true);
    flyTo(Math.round(strip.current!.scrollLeft / PITCH) + by, Math.abs(by) > 1 ? 700 : 260);
  }

  /** The dotted way on to tomorrow goes up, as far as there is room. */
  const rise = Math.max(-54, 34 - heightAt(end));
  const {day, blocks, isPerfect} = days[at];
  const words = dayInWords(data, day);

  return (
    <div className="flight">
      <div className="flight-card" aria-hidden>
        <p className="mono">{relativeDay(day, today)}</p>
        <p className="flight-total">
          <strong>
            {[...String(blocks.length)].map((digit, index, all) => (
              <Digit key={all.length - index} value={Number(digit)} />
            ))}
          </strong>
          {plural(blocks.length, 'thing')} done
        </p>
        <p>{words}</p>
        {isPerfect && (
          <p className="flight-perfect">
            <span className="hero-dot" /> Every habit kept
          </p>
        )}
      </div>
      <div className="flight-sky">
        <div
          ref={strip}
          className="flight-strip"
          role="slider"
          tabIndex={0}
          aria-label="The day the plane is at"
          aria-valuemin={0}
          aria-valuemax={end}
          aria-valuenow={at}
          aria-valuetext={`${formatDay(day, 'long')}: ${count(blocks.length, 'thing')} done. ${words}`}
          onScroll={follow}
          onWheel={event => Math.abs(event.deltaX) > Math.abs(event.deltaY) && cancelAnimationFrame(glide.current)}
          onPointerDown={down}
          onPointerMove={move}
          onPointerUp={up}
          onPointerCancel={up}
          onKeyDown={key}>
          <div className="flight-track">
            <svg width={end * PITCH} height={HEIGHT} aria-hidden>
              <clipPath id="flown">
                <rect ref={flown} x="-20" y="0" height={HEIGHT} width="0" />
              </clipPath>
              <path className="flight-ahead" d={line} />
              <path className="flight-behind" clipPath="url(#flown)" d={line} />
              <path className="flight-next" d={`M${end * PITCH} ${heightAt(end)}c90 0 130 ${rise} 230 ${rise}`} />
              <text className="flight-tomorrow" x={end * PITCH + 246} y={heightAt(end) + rise + 8}>
                tomorrow
              </text>
              {days.map(({day, blocks, isPerfect}, index) => (
                <g key={day}>
                  <line x1={index * PITCH} x2={index * PITCH} y1={AXIS} y2={AXIS - (weekdayOf(day) === 1 ? 16 : 7)} />
                  {weekdayOf(day) === 1 && (
                    <text className="flight-date" x={index * PITCH} y={AXIS + 22}>
                      {formatDay(day)}
                    </text>
                  )}
                  {blocks.length > 0 && (
                    <circle data-perfect={isPerfect || undefined} cx={index * PITCH} cy={heightAt(index)} r={isPerfect ? 5.5 : 3.5} />
                  )}
                </g>
              ))}
            </svg>
          </div>
        </div>
        <span className="flight-needle" aria-hidden />
        <span ref={plane} className="flight-plane" aria-hidden />
      </div>
      <div className="flight-foot">
        <div className="flight-months" role="group" aria-label="Fly to a month">
          {months.slice(-12).map(({name, index}) => (
            <button key={index} type="button" className="mono" aria-pressed={index === month?.index} onClick={() => flyTo(index, 1400)}>
              {name}
            </button>
          ))}
        </div>
        {!hasFlown && <Note arrow="up">drag the sky to fly back</Note>}
      </div>
    </div>
  );
}
