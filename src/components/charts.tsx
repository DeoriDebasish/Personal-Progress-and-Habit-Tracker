import {Card} from '@astryxdesign/core/Card';
import {Text} from '@astryxdesign/core/Text';
import {VStack} from '@astryxdesign/core/VStack';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {formatDay, formatNumber, relativeDay} from '../data/days';
import type {Point, Span} from '../data/metrics';
import type {Day, Weight} from '../data/types';
import {isCalm} from '../isCalm';
import {axisTicks} from './axisTicks';

/** Graphs stand on a field of color, so everything in them is ink. */
const INK = 'var(--color-text-primary)';
const FIELD = 'var(--area)';

/** Graphs grow in once, when they open. */
const arrival = {isAnimationActive: !isCalm(), animationDuration: 900, animationEasing: 'ease-out'} as const;

const margin = {top: 12, right: 12, bottom: 0, left: 0};
const axis = {
  axisLine: false,
  tickLine: false,
  tick: {fontSize: 12, fontFamily: 'var(--font-family-code)', fill: 'var(--color-text-secondary)'},
};
const grid = <CartesianGrid vertical={false} stroke="var(--color-border)" />;
const line = {stroke: INK, strokeWidth: 2.5, strokeLinecap: 'round', strokeLinejoin: 'round', ...arrival} as const;
const dot = {r: 4.5, fill: INK, fillOpacity: 1, stroke: FIELD, strokeWidth: 2};
const guide = {stroke: INK, strokeDasharray: '2 5'};
/** More dots than this would touch each other on a phone. */
const MOST_DOTS = 12;

function yAxis(ticks: number[], format: (value: number) => string = formatNumber) {
  return <YAxis width="auto" domain={[ticks[0], ticks.at(-1)!]} ticks={ticks} interval={0} tickFormatter={format} {...axis} />;
}

/** The box that follows the pointer. The value leads and the day follows. */
function Readout<T>({active, payload, read}: {active?: boolean; payload?: {payload: T}[]; read: (entry: T) => [string, string]}) {
  if (!active || !payload?.length) return null;
  const [value, label] = read(payload[0].payload);
  return (
    <Card className="readout" padding={3} elevation="med">
      <VStack gap={0}>
        <Text weight="semibold">{value}</Text>
        <Text color="secondary">{label}</Text>
      </VStack>
    </Card>
  );
}

/** "Yesterday", "Dec 14 to Dec 20" or "November 2026". */
export function nameOf({from, to}: Pick<Point, 'from' | 'to'>, span: Span, today: Day): string {
  const isNow = to === today;
  if (span === 'day') return relativeDay(from, today);
  if (span === 'week') return isNow ? 'This week so far' : `${formatDay(from)} to ${formatDay(to)}`;
  return isNow ? `${formatDay(from, 'monthYear')} so far` : formatDay(from, 'monthYear');
}

interface ChartProps {
  points: Point[];
  span: Span;
  today: Day;
  height: number;
  /** The value of a point in words. */
  read: (value: number) => string;
}

function useParts({points, span, today, read}: Omit<ChartProps, 'height'>) {
  const last = points.at(-1)!.from;
  const tick = (day: Day): string => {
    if (span === 'month') return formatDay(day, 'month');
    if (day === last) return span === 'week' ? 'This week' : 'Today';
    return formatDay(day);
  };
  // Every fifth day, counted back from today.
  const days = points.filter((_, index) => (points.length - 1 - index) % 5 === 0).map(({from}) => from);
  return {
    xAxis: (
      <XAxis
        dataKey="from"
        scale="band"
        ticks={span === 'day' ? days : undefined}
        tickFormatter={tick}
        minTickGap={12}
        {...axis}
      />
    ),
    readout: (
      <Readout<Point>
        read={point => [point.value === null ? 'Nothing logged' : read(point.value), nameOf(point, span, today)]}
      />
    ),
  };
}

/** A column for each day, week or month. The last one is still filling up, so it is only an outline. */
export function ColumnsChart({height, ...props}: ChartProps) {
  const {xAxis, readout} = useParts(props);
  const last = props.points.length - 1;
  const columns = props.points.map((point, index) => ({
    ...point,
    fill: index === last ? FIELD : INK,
    stroke: INK,
    strokeWidth: index === last && point.value ? 2 : 0,
  }));
  return (
    <ResponsiveContainer width="100%" height={height}>
      <BarChart data={columns} margin={margin}>
        {grid}
        {xAxis}
        {yAxis(axisTicks(0, Math.max(...props.points.map(({value}) => value ?? 0))))}
        <Tooltip cursor={{fill: 'var(--color-border)', opacity: 0.6}} isAnimationActive={false} content={readout} />
        <Bar dataKey="value" maxBarSize={28} radius={[4, 4, 0, 0]} {...arrival} />
      </BarChart>
    </ResponsiveContainer>
  );
}

/** A share from 0 to 1, always drawn against the full 100%. */
export function ShareChart({height, ...props}: ChartProps) {
  const {xAxis, readout} = useParts(props);
  const logged = props.points.filter(({value}) => value !== null).length;
  return (
    <ResponsiveContainer width="100%" height={height}>
      <AreaChart data={props.points} margin={margin}>
        {grid}
        {xAxis}
        {yAxis([0, 0.5, 1], value => `${value * 100}%`)}
        <Tooltip cursor={guide} isAnimationActive={false} content={readout} />
        <Area
          type="linear"
          dataKey="value"
          fill={INK}
          fillOpacity={0.12}
          dot={logged <= MOST_DOTS && dot}
          activeDot={{...dot, r: 6.5}}
          // Days with nothing planned are not a gap.
          connectNulls
          {...line}
        />
      </AreaChart>
    </ResponsiveContainer>
  );
}

const time = (day: Day): number => Date.parse(`${day}T12:00:00Z`);
const dayAt = (value: number): Day => new Date(value).toISOString().slice(0, 10);

/** Days sit at their true distance from each other. */
export function WeightChart({weights, height}: {weights: Weight[]; height: number}) {
  const kilos = weights.map(({kg}) => kg);
  return (
    <ResponsiveContainer width="100%" height={height}>
      <LineChart data={weights.map(entry => ({...entry, at: time(entry.date)}))} margin={margin}>
        {grid}
        <XAxis
          dataKey="at"
          type="number"
          domain={['dataMin', 'dataMax']}
          tickFormatter={(value: number) => formatDay(dayAt(value))}
          minTickGap={32}
          padding={{left: 16, right: 16}}
          {...axis}
        />
        {yAxis(axisTicks(Math.min(...kilos) - 0.5, Math.max(...kilos) + 0.5))}
        <Tooltip
          cursor={guide}
          isAnimationActive={false}
          content={<Readout<Weight> read={({date, kg}) => [`${formatNumber(kg)} kg`, formatDay(date, 'medium')]} />}
        />
        <Line
          type="linear"
          dataKey="kg"
          dot={weights.length <= MOST_DOTS && dot}
          activeDot={{...dot, r: 6.5}}
          {...line}
        />
      </LineChart>
    </ResponsiveContainer>
  );
}
