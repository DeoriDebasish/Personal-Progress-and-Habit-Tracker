import {HStack} from '@astryxdesign/core/HStack';
import {Text} from '@astryxdesign/core/Text';
import {VStack} from '@astryxdesign/core/VStack';
import {type KeyboardEvent, type PointerEvent, useEffect, useMemo, useRef, useState} from 'react';
import {colorOf} from '../areas';
import {addDays, count, daysBetween, formatDay, lastDays, relativeDay, weekStart} from '../data/days';
import {areas, type Level, squares} from '../data/insights';
import type {AppData, Day} from '../data/types';
import {pageLabels} from '../usePage';
import {PageSection} from './PageFrame';

/** The size of a dot, as a share of its place, for each level. An empty day keeps a pinprick. */
const sizes: Record<Level, number> = {0: 0.12, 1: 0.36, 2: 0.56, 3: 0.78, 4: 1};

const LABELS = 104;
const HEADER = 34;
const GAP = 5;
const WEEK_GAP = 10;

function useWidth() {
  const ref = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  useEffect(() => {
    const observer = new ResizeObserver(([entry]) => setWidth(Math.floor(entry.contentRect.width)));
    observer.observe(ref.current!);
    return () => observer.disconnect();
  }, []);
  return [ref, width] as const;
}

/**
 * The last few weeks as rows of dots: a row for each thing you track and a dot
 * for each day, larger the more you did.
 */
export function DayDots({data, today}: {data: AppData; today: Day}) {
  const [box, width] = useWidth();
  const [active, setActive] = useState<{row: number; column: number} | null>(null);

  // As many whole weeks as fit, stretched to fill the width.
  const weeks = Math.min(8, Math.max(2, Math.floor((width - LABELS) / 160)));
  const pitch = Math.min(40, (width - LABELS - 4 - (weeks - 1) * WEEK_GAP + GAP) / (weeks * 7));
  const size = pitch - GAP;
  const lastDay = addDays(weekStart(today), 6);
  const days = useMemo(() => lastDays(lastDay, weeks * 7), [lastDay, weeks]);
  const rows = useMemo(() => squares(data, days), [data, days]);
  const todayColumn = days.length - 1 - daysBetween(today, lastDay);

  const x = (column: number) => LABELS + column * pitch + Math.floor(column / 7) * WEEK_GAP;
  const y = (row: number) => HEADER + 5 + row * (pitch + 6);
  const height = y(areas.length) + 4;

  function point(event: PointerEvent<SVGSVGElement>): void {
    const bounds = event.currentTarget.getBoundingClientRect();
    const row = areas.findLastIndex((_, index) => event.clientY - bounds.top + GAP / 2 >= y(index));
    const left = event.clientX - bounds.left + GAP / 2;
    const column = days.findLastIndex((_, index) => left >= x(index));
    const isInside = row >= 0 && column >= 0 && column <= todayColumn;
    setActive(isInside ? {row, column} : null);
  }

  function step(event: KeyboardEvent): void {
    const [down, right] = {ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1]}[event.key] ?? [];
    if (down === undefined || right === undefined) return;
    event.preventDefault();
    setActive(from => ({
      row: Math.min(areas.length - 1, Math.max(0, (from?.row ?? 0) + down)),
      column: Math.min(todayColumn, Math.max(0, (from?.column ?? todayColumn) + right)),
    }));
  }

  const area = active && areas[active.row];
  const readout = area && `${pageLabels[area]}, ${relativeDay(days[active.column], today)}: ${rows[area][active.column].text}`;
  const summary = areas.map(name => `${pageLabels[name]} on ${count(rows[name].filter(({level}) => level).length, 'day')}`);

  return (
    <PageSection
      title="Day by day"
      aside={
        <VStack aria-live="polite">{readout ? <Text hasTabularNumbers>{readout}</Text> : <Legend weeks={weeks} />}</VStack>
      }>
      <VStack ref={box} minHeight={height || 200}>
        {width > 0 && (
          <svg
            className="day-dots"
            width={width}
            height={height}
            role="img"
            aria-label={`${summary.join(', ')}. Use the arrow keys to read a day.`}
            tabIndex={0}
            onPointerMove={point}
            onPointerLeave={() => setActive(null)}
            onKeyDown={step}
            onBlur={() => setActive(null)}>
            {Array.from({length: weeks}, (_, week) => (
              <text key={week} className="day-dots-week" x={x(week * 7)} y={12}>
                {week === weeks - 1 ? 'This week' : formatDay(days[week * 7])}
              </text>
            ))}
            <rect
              className="day-dots-today"
              x={x(todayColumn) - 3}
              y={y(0) - 5}
              width={size + 6}
              height={y(areas.length - 1) - y(0) + size + 10}
              rx={size / 2 + 3}
            />
            {areas.map((name, row) => (
              <g key={name}>
                <circle cx={6} cy={y(row) + size / 2} r={6} fill={colorOf(name)} />
                <text x={22} y={y(row) + size / 2} dominantBaseline="central">
                  {pageLabels[name]}
                </text>
                {rows[name].map(({level}, column) => (
                  <circle
                    key={days[column]}
                    className="day-dot"
                    data-ahead={column > todayColumn || undefined}
                    cx={x(column) + size / 2}
                    cy={y(row) + size / 2}
                    r={(size / 2) * sizes[column > todayColumn ? 0 : level]}
                  />
                ))}
              </g>
            ))}
            {active && (
              <circle
                className="day-dots-active"
                cx={x(active.column) + size / 2}
                cy={y(active.row) + size / 2}
                r={size / 2 + 2}
              />
            )}
          </svg>
        )}
      </VStack>
    </PageSection>
  );
}

function Legend({weeks}: {weeks: number}) {
  return (
    <HStack gap={8} vAlign="center" wrap="wrap">
      <Text className="mono">Last {weeks} weeks</Text>
      <HStack gap={3} vAlign="center">
        <Text className="mono">Less</Text>
        <svg width="104" height="20" aria-hidden className="day-dots">
          {([0, 1, 2, 3, 4] as const).map(level => (
            <circle key={level} className="day-dot" cx={10 + level * 21} cy={10} r={9 * sizes[level]} />
          ))}
        </svg>
        <Text className="mono">More</Text>
      </HStack>
    </HStack>
  );
}
