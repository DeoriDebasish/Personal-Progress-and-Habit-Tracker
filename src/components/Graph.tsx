import {HStack} from '@astryxdesign/core/HStack';
import {StackItem} from '@astryxdesign/core/Stack';
import {Text} from '@astryxdesign/core/Text';
import {VStack} from '@astryxdesign/core/VStack';
import {type ReactNode, useMemo} from 'react';
import {addDays, formatDay, formatNumber, plural, relativeDay} from '../data/days';
import type {Area} from '../data/insights';
import {type Measure, type Metric, metric, type Span} from '../data/metrics';
import {useData} from '../data/store';
import type {Weight} from '../data/types';
import {useToday} from '../data/useToday';
import {ColumnsChart, ShareChart, WeightChart} from './charts';
import {Tile} from './PageFrame';

export const spanNames: Record<Span, {length: string; now: string}> = {
  day: {length: '30 days', now: 'today'},
  week: {length: '12 weeks', now: 'this week'},
  month: {length: '12 months', now: 'this month'},
};

interface Wording {
  /** The page it belongs to. */
  area: Area;
  /** What the graph is about. */
  title: string;
  /** What one column of it shows. */
  shows: (span: Span) => string;
  figure: (value: number) => string;
  unit: (value: number) => string;
}

export const percent = (share: number): string => `${Math.round(share * 100)}%`;

export const wording: Record<Measure, Wording> = {
  habits: {area: 'habits', title: 'Habits', shows: span => `Planned days kept each ${span}`, figure: percent, unit: () => 'kept'},
  lessons: {area: 'study', title: 'Lessons', shows: span => `Lessons finished each ${span}`, figure: formatNumber, unit: value => plural(value, 'lesson')},
  minutes: {area: 'fitness', title: 'Workouts', shows: span => `Workout minutes each ${span}`, figure: formatNumber, unit: () => 'min'},
  steps: {area: 'fitness', title: 'Steps', shows: () => 'Steps a day', figure: value => formatNumber(Math.round(value)), unit: () => 'steps a day'},
  tasks: {area: 'projects', title: 'Tasks', shows: span => `Tasks done each ${span}`, figure: formatNumber, unit: value => plural(value, 'task')},
  pages: {area: 'books', title: 'Pages', shows: span => `Pages read each ${span}`, figure: formatNumber, unit: value => plural(value, 'page')},
};

/** How the figure compares with the time before, or what it is so far this week. */
function compare({total, before, points}: Metric, figure: (value: number) => string, span: Span): string {
  const {length, now} = spanNames[span];
  if (total !== null && before !== null) {
    if (figure(total) === figure(before)) return `The same as the ${length} before`;
    return `${total > before ? 'Up' : 'Down'} from ${figure(before)} in the ${length} before`;
  }
  const current = points.at(-1)!.value;
  return current ? `${figure(current)} ${now}` : `Nothing ${now} yet`;
}

interface LeadProps {
  figure: string;
  unit: string;
  note: string;
  isLarge?: boolean;
  /** The graph behind the figure. It sits beside it, or below it where there is no room. */
  children: ReactNode;
}

/** The one number that matters, what it compares to, and its graph. */
function Lead({figure, unit, note, isLarge, children}: LeadProps) {
  return (
    <HStack gap={4} wrap="wrap">
      <VStack gap={1} style={{flex: '1 1 13rem'}}>
        <HStack gap={2} style={{alignItems: 'baseline'}}>
          <Text type={isLarge ? 'display-1' : 'display-3'}>{figure}</Text>
          <Text type="large" color="secondary">
            {unit}
          </Text>
        </HStack>
        <Text color="secondary">{note}</Text>
      </VStack>
      {/* Takes all the room the figure does not need. */}
      <StackItem style={{flex: '99 1 28rem', minInlineSize: 0}}>{children}</StackItem>
    </HStack>
  );
}

interface GraphProps {
  measure: Measure;
  span?: Span;
  isLarge?: boolean;
}

/** One thing you track over time, with its figure. */
export function Graph({measure, span = 'week', isLarge}: GraphProps) {
  const data = useData();
  const today = useToday();
  const result = useMemo(() => metric(data, measure, span, today), [data, measure, span, today]);
  const {figure, unit} = wording[measure];
  const {total, points} = result;

  if (!total) return <Text color="secondary">Nothing in the last {spanNames[span].length}</Text>;

  const Chart = measure === 'habits' ? ShareChart : ColumnsChart;
  return (
    <Lead figure={figure(total)} unit={unit(total)} note={compare(result, figure, span)} isLarge={isLarge}>
      <Chart
        points={points}
        span={span}
        today={today}
        height={isLarge ? 240 : 160}
        read={value => `${figure(value)} ${unit(value)}`}
      />
    </Lead>
  );
}

/** Weight over the last so many days, against where it started. */
export function WeightGraph({days, isLarge}: {days: number; isLarge?: boolean}) {
  const {weights} = useData();
  const today = useToday();
  const recent = weights.filter(({date}) => date > addDays(today, -days));
  const latest = recent.at(-1);
  if (!latest) return <Text color="secondary">Nothing in this time</Text>;

  return (
    <Lead figure={formatNumber(latest.kg)} unit="kg" note={since(recent[0], latest, relativeDay(latest.date, today))} isLarge={isLarge}>
      <WeightChart weights={recent} height={isLarge ? 240 : 160} />
    </Lead>
  );
}

function since(first: Weight, latest: Weight, when: string): string {
  if (first === latest) return when;
  if (first.kg === latest.kg) return `The same as on ${formatDay(first.date)}`;
  return `${latest.kg > first.kg ? 'Up' : 'Down'} from ${formatNumber(first.kg)} on ${formatDay(first.date)}`;
}

/** The graph on a page of its own subject. It stays away until there is something in it. */
export function RecentGraph({measure, span = 'week', isLarge}: GraphProps) {
  const data = useData();
  const today = useToday();
  if (!metric(data, measure, span, today).total) return null;
  return (
    <Tile area={wording[measure].area} title={wording[measure].shows(span)} aside={`Last ${spanNames[span].length}`}>
      <Graph measure={measure} span={span} isLarge={isLarge} />
    </Tile>
  );
}
