import {Button} from '@astryxdesign/core/Button';
import {Icon} from '@astryxdesign/core/Icon';
import {ArrowRight, Check} from 'lucide-react';
import {type CSSProperties, type PointerEvent, type ReactNode, type RefObject, useEffect, useRef, useState} from 'react';
import {areaStyle} from '../areas';
import {setBookPage} from '../data/changes';
import {formatNumber} from '../data/days';
import {likelyPage, type Todo} from '../data/plan';
import {change} from '../data/store';
import type {Day} from '../data/types';
import {isCalm} from '../isCalm';
import {sendOff} from '../sky/PaperPlanes';
import {Ruler} from './Ruler';

const SHOWN = 4;
/** How far a card has to be thrown to count. */
const THROW = 110;
/** A finger has less room than a mouse. */
const SWIPE = 80;

/** Cards lie a little askew, each in its own way. */
function tiltOf(id: string): number {
  let sum = 0;
  for (const letter of id) sum = (sum * 31 + letter.charCodeAt(0)) % 997;
  return (sum % 13) - 6 || 5;
}

/** A card for something to do, or one with a button that opens something instead. */
export interface DeckCard extends Todo {
  button?: {label: string; onClick: () => void};
}

interface DeckProps {
  ref: RefObject<HTMLDivElement | null>;
  cards: DeckCard[];
  today: Day;
  /** Shown once nothing is left. */
  children: ReactNode;
}

/**
 * Everything that is left for today as a stack of paper. A finished card folds
 * into a plane and flies off, and one you put off slides under the others.
 *
 * With a mouse you throw it up when it is done, and to a side for later. Up and
 * down is how a finger scrolls the page, so there it is right and left.
 */
export function Deck({ref, cards, today, children}: DeckProps) {
  // Cards you put off go to the bottom, for as long as the page is open.
  const [later, setLater] = useState<string[]>([]);
  const stack = [...cards].sort((a, b) => later.indexOf(a.id) - later.indexOf(b.id));
  // The first few are dealt one by one as the page opens.
  const [dealt] = useState(() => stack.slice(0, SHOWN).map(({id}) => id));
  const keepsFocus = useRef(false);
  const top = stack[0]?.id;

  // The next card takes over the keyboard from the one that left.
  useEffect(() => {
    if (!keepsFocus.current) return;
    keepsFocus.current = false;
    ref.current?.querySelector<HTMLElement>('[data-place="0"] button')?.focus({preventScroll: true});
  }, [top, ref]);

  return (
    <div ref={ref} className="deck">
      {cards.length === 0 && <div className="deck-empty">{children}</div>}
      {/* Always in the same order, because a card that moves in the page would be dealt again. */}
      {cards.map(card => {
        const place = stack.indexOf(card);
        // The one you put off last is still on its way under the others.
        if (place >= SHOWN && card.id !== later.at(-1)) return null;
        return (
          <Card
            key={card.id}
            card={card}
            place={place}
            left={cards.length}
            turn={dealt.indexOf(card.id)}
            today={today}
            onLeave={() => (keepsFocus.current = true)}
            onLater={() => {
              keepsFocus.current = true;
              setLater(list => [...list.filter(id => id !== card.id), card.id]);
            }}
          />
        );
      })}
    </div>
  );
}

interface CardProps {
  card: DeckCard;
  /** 0 is on top. */
  place: number;
  left: number;
  /** When it is dealt as the page opens, from 0. It is -1 for any card after that. */
  turn: number;
  today: Day;
  onLeave: () => void;
  onLater: () => void;
}

function Card({card, place, left, turn, today, onLeave, onLater}: CardProps) {
  const {area, book, button, finish: finishing, title} = card;
  const ref = useRef<HTMLElement>(null);
  const drag = useRef<{x: number; y: number; isMouse: boolean} | null>(null);
  const [page, setPage] = useState(book ? likelyPage(book) : 0);
  // A new card is dealt right away. One that comes up at the bottom was there all along.
  const [arrival] = useState<CSSProperties>(() =>
    turn >= 0 ? {animationDelay: `${500 - turn * 80}ms`} : place < SHOWN - 1 ? {} : {animationName: 'appear'},
  );
  const isTop = place === 0;
  const tilt = isTop ? tiltOf(card.id) / 3 : tiltOf(card.id);

  function finish(): void {
    if (button) return button.onClick();
    const sheet = ref.current!;
    sendOff(sheet, area, {width: sheet.offsetWidth, height: sheet.offsetHeight, angle: tilt});
    onLeave();
    change(book ? setBookPage(book.id, page, today) : finishing!);
  }

  const place3d = (x: number, y: number, isHeld: boolean) => {
    const {style, dataset} = ref.current!;
    style.setProperty('--x', `${x}px`);
    style.setProperty('--y', `${y}px`);
    style.setProperty('--turn', `${x / 18}deg`);
    style.setProperty('--swipe', drag.current?.isMouse ? '0' : String(x / SWIPE));
    if (isHeld) dataset.held = '';
    else delete dataset.held;
  };

  /** It slides off the stack from where you let go of it, and back in under the others. */
  function putOff(x = 0, y = 0): void {
    const sheet = ref.current!;
    const side = x < 0 ? -1 : 1;
    place3d(0, 0, true);
    // Without a change to its place in between, it would glide back on top first.
    void sheet.offsetWidth;
    place3d(0, 0, false);
    onLater();
    if (isCalm()) return;
    sheet.animate(
      [
        {translate: `${x}px ${y}px`, rotate: `${x / 18}deg`, zIndex: 10, easing: 'cubic-bezier(0.3, 0, 0.3, 1)'},
        {translate: `${side * 104}% -3%`, rotate: `${side * 9}deg`, zIndex: 10, offset: 0.45, easing: 'cubic-bezier(0.5, 0, 0.2, 1)'},
        {zIndex: 4, offset: 0.46},
        {translate: '0 0', rotate: '0deg', zIndex: 4},
      ],
      {duration: 850},
    );
  }

  function down(event: PointerEvent<HTMLElement>): void {
    if (!isTop || event.button || (event.target as Element).closest('button, .ruler')) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    drag.current = {x: event.clientX, y: event.clientY, isMouse: event.pointerType === 'mouse'};
  }
  function move(event: PointerEvent<HTMLElement>): void {
    if (drag.current) {
      const {x, y, isMouse} = drag.current;
      return place3d(event.clientX - x, isMouse ? event.clientY - y : 0, true);
    }
    if (!isTop || event.pointerType !== 'mouse') return;
    // The card leans away from the pointer.
    const box = event.currentTarget.getBoundingClientRect();
    event.currentTarget.style.setProperty('--lean-x', `${((event.clientY - box.top) / box.height - 0.5) * -9}deg`);
    event.currentTarget.style.setProperty('--lean-y', `${((event.clientX - box.left) / box.width - 0.5) * 11}deg`);
  }
  function up(event: PointerEvent): void {
    if (!drag.current) return;
    const {isMouse} = drag.current;
    const x = event.clientX - drag.current.x;
    const y = isMouse ? event.clientY - drag.current.y : 0;
    const isDone = isMouse ? y < -THROW && Math.abs(y) > Math.abs(x) : x > SWIPE;
    drag.current = null;
    if (isDone && !button) return finish();
    if (Math.abs(x) > (isMouse ? THROW : SWIPE) && left > 1) return putOff(x, y);
    place3d(0, 0, false);
  }
  /** The browser took over, because the finger scrolls the page. */
  function cancel(): void {
    if (!drag.current) return;
    drag.current = null;
    place3d(0, 0, false);
  }
  const rest = () => {
    ref.current?.style.setProperty('--lean-x', '0deg');
    ref.current?.style.setProperty('--lean-y', '0deg');
  };

  return (
    <article
      ref={ref}
      className="sheet"
      data-place={place}
      inert={!isTop}
      onPointerDown={down}
      onPointerMove={move}
      onPointerUp={up}
      onPointerCancel={cancel}
      onPointerLeave={rest}
      style={{...areaStyle(area), ...arrival, '--place': Math.min(place, SHOWN), '--tilt': `${tilt}deg`} as CSSProperties}>
      <svg className="sheet-folds" viewBox="0 0 100 127" preserveAspectRatio="none" aria-hidden>
        <path d="M50 0 0 50M50 0 100 50M50 0 11 127M50 0 89 127M50 0V127" vectorEffect="non-scaling-stroke" />
      </svg>
      <span className="sheet-number" aria-hidden>
        {formatNumber(left - place)}
      </span>
      <p className="mono">{card.kind}</p>
      <p className="mono sheet-swipe" aria-hidden>
        {(!button || left > 1) && <span>{button ? 'Next' : 'Done'}</span>}
        {left > 1 && <span data-side="left">{button ? 'Next' : 'Later'}</span>}
      </p>
      <div className="sheet-text">
        <h2 data-length={title.length > 44 ? 'long' : title.length > 20 ? 'medium' : undefined}>{title}</h2>
        <p>{card.note}</p>
      </div>
      {book && (
        <Ruler
          label={`Page you reached in ${title}`}
          value={page}
          min={Math.min(book.page + 1, book.pages)}
          max={book.pages}
          onChange={setPage}
        />
      )}
      <div className="sheet-actions">
        <Button
          variant="primary"
          size="lg"
          label={button?.label ?? (book ? `Read to page ${formatNumber(page)}` : 'Done')}
          endContent={!button && <Icon icon={Check} />}
          onClick={finish}
        />
        {left > 1 && (
          <Button size="lg" label={button ? 'Next' : 'Later'} endContent={!book && <Icon icon={ArrowRight} />} onClick={() => putOff()} />
        )}
      </div>
    </article>
  );
}
