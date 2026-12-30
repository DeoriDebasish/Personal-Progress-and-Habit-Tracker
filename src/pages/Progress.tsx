import {Button} from '@astryxdesign/core/Button';
import {Collapsible} from '@astryxdesign/core/Collapsible';
import {Grid} from '@astryxdesign/core/Grid';
import {Heading} from '@astryxdesign/core/Heading';
import {HStack} from '@astryxdesign/core/HStack';
import {ProgressBar} from '@astryxdesign/core/ProgressBar';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {pixel, proportional, Table, type TableColumn} from '@astryxdesign/core/Table';
import {Text} from '@astryxdesign/core/Text';
import {VStack} from '@astryxdesign/core/VStack';
import {Elevator} from '@lucasmarkes/hairline/react';
import {type ReactNode, useMemo, useState} from 'react';
import {nameOf} from '../components/charts';
import {DayDots} from '../components/DayDots';
import {EmptyPage} from '../components/EmptyPage';
import {Flight} from '../components/Flight';
import {Giant} from '../components/Giant';
import {Graph, percent, spanNames, WeightGraph, wording} from '../components/Graph';
import {DateLabel, PageBody, PageFrame, PageSection, Tile} from '../components/PageFrame';
import {blocks, busyRun, loggedDays} from '../data/blocks';
import {addDays, count, daysBetween, formatDay, formatNumber, plural} from '../data/days';
import {doneCount, isFinished, kept, longestStreak, shelfOf} from '../data/insights';
import {type Measure, measures, metric, type Point, type Span, timeline} from '../data/metrics';
import {useData} from '../data/store';
import {useToday} from '../data/useToday';
import {Hero} from '../sky/Sky';
import {linkTo} from '../usePage';

const spans: Span[] = ['day', 'week', 'month'];

export function Progress() {
  const data = useData();
  const today = useToday();
  const [span, setSpan] = useState<Span>('week');
  const days = useMemo(() => loggedDays(data, today), [data, today]);

  // Only what you use gets a graph.
  const used = measures.filter(measure => metric(data, measure, 'day', today).first);
  const hasWeight = data.weights.length > 0;
  const smaller = used.filter(measure => measure !== 'habits');
  const [beforeWeight, afterWeight] = [smaller.filter(isBeforeWeight), smaller.filter(measure => !isBeforeWeight(measure))];
  const start = timeline(today, span)[0].from;

  if (!used.length && !hasWeight) {
    return (
      <PageFrame name="progress" line="Your days as one long flight">
        <EmptyPage
          figure={Elevator}
          title="Nothing to show yet"
          description="Tick a habit, finish a lesson or log a workout, and your flight starts here."
          actions={<Button label="Go to today" variant="primary" href={linkTo('today')} />}
        />
      </PageFrame>
    );
  }

  const tile = (measure: Measure, isLarge = false) => (
    <Tile key={measure} area={wording[measure].area} title={wording[measure].shows(span)} aside={`Last ${spanNames[span].length}`}>
      <Graph measure={measure} span={span} isLarge={isLarge} />
    </Tile>
  );
  const recent = blocks(data).filter(({day}) => day > addDays(today, -30)).length;

  return (
    <>
      <Hero page="progress" className="hero-progress">
        <div className="hero-text">
          <DateLabel />
          <Giant isTitle lines={['Progress', `${count(recent, 'thing')} in 30 days`]} />
        </div>
        <Flight days={days} today={today} />
      </Hero>
      <PageBody area="progress">
        <AddsUp days={days} />
        <PageSection
          title="Over time"
          aside={
            <SegmentedControl label="How far back" value={span} onChange={value => setSpan(value as Span)}>
              {spans.map(value => (
                <SegmentedControlItem key={value} value={value} label={spanNames[value].length} />
              ))}
            </SegmentedControl>
          }>
          <VStack gap={6}>
            {used.includes('habits') && tile('habits', true)}
            {(smaller.length > 0 || hasWeight) && (
              <Grid columns={{minWidth: 320, max: 2}} gap={6}>
                {beforeWeight.map(measure => tile(measure))}
                {hasWeight && (
                  <Tile area="fitness" title="Weight each time you logged it" aside={`Last ${spanNames[span].length}`}>
                    <WeightGraph days={daysBetween(start, today) + 1} />
                  </Tile>
                )}
                {afterWeight.map(measure => tile(measure))}
              </Grid>
            )}
          </VStack>
        </PageSection>
        <DayDots data={data} today={today} />
        <Grid columns={{minWidth: 320, max: 2}} gap={10}>
          <HabitByHabit span={span} />
          <HowFarAlong />
        </Grid>
        {used.length > 0 && <Numbers used={used} span={span} />}
      </PageBody>
    </>
  );
}

/** Weight sits with the other fitness graphs. */
const isBeforeWeight = (measure: Measure): boolean => ['lessons', 'minutes', 'steps'].includes(measure);

/** Four large numbers over everything, on cards that tip up as you reach them. */
function AddsUp({days}: {days: ReturnType<typeof loggedDays>}) {
  const data = useData();
  const today = useToday();
  const fullest = days.reduce((best, entry) => (entry.blocks.length > best.blocks.length ? entry : best));
  const perfect = days.filter(({isPerfect}) => isPerfect).length;
  const run = busyRun(data, today);
  const all = blocks(data);
  const first = all.map(({day}) => day).sort()[0];
  const cards = [
    {value: all.length, label: `${plural(all.length, 'thing')} done${first ? ` since ${formatDay(first)}` : ''}`},
    {value: run, label: `${plural(run, 'day')} in a row with something done`},
    {value: fullest.blocks.length, label: `${plural(fullest.blocks.length, 'thing')} on ${formatDay(fullest.day)}, your fullest day`},
    {value: perfect, label: `${plural(perfect, 'day')} with every habit kept`},
  ];
  return (
    <PageSection title="What it adds up to">
      <div className="sums">
        {cards.map(({value, label}, index) => (
          <div key={label} className="sum">
            <span className="sum-place" aria-hidden>
              0{index + 1}
            </span>
            <strong>{formatNumber(value)}</strong>
            <span>{label}</span>
          </div>
        ))}
      </div>
    </PageSection>
  );
}

/** One thing with its share as a figure, a bar, and a fact under it. */
function Share({name, share, children}: {name: string; share: number; children: ReactNode}) {
  return (
    <VStack className="share" gap={2}>
      <HStack gap={4} hAlign="between" vAlign="center">
        <Text className="row-title" wordBreak="break-word">
          {name}
        </Text>
        <Text className="row-title" hasTabularNumbers>
          {percent(share)}
        </Text>
      </HStack>
      <ProgressBar label={name} isLabelHidden value={share * 100} />
      <Text color="secondary">{children}</Text>
    </VStack>
  );
}

/** Every habit from the most kept to the least. */
function HabitByHabit({span}: {span: Span}) {
  const {habits} = useData();
  const today = useToday();
  const start = timeline(today, span)[0].from;
  const rows = habits
    .map(habit => ({habit, ...kept(habit, start, today, today)}))
    .filter(({planned}) => planned > 0)
    .sort((a, b) => b.done / b.planned - a.done / a.planned);
  if (!rows.length) return null;

  return (
    <PageSection title="Habit by habit" aside={`Last ${spanNames[span].length}`}>
      <VStack gap={0}>
        {rows.map(({habit, done, planned}) => (
          <Share key={habit.id} name={habit.name} share={done / planned}>
            Best run: {formatNumber(longestStreak(habit, today))} in a row
          </Share>
        ))}
      </VStack>
    </PageSection>
  );
}

/** Courses, projects and books you are in the middle of, the nearest to done first. */
function HowFarAlong() {
  const {courses, projects, books} = useData();
  const reading = books.filter(book => shelfOf(book) === 'reading');
  const rows = [
    ...courses
      .filter(({lessons}) => lessons.length && !isFinished(lessons))
      .map(({id, name, lessons}) => ({id, name, done: doneCount(lessons), all: lessons.length, noun: 'lesson'})),
    ...projects
      .filter(({tasks}) => tasks.length && !isFinished(tasks))
      .map(({id, name, tasks}) => ({id, name, done: doneCount(tasks), all: tasks.length, noun: 'task'})),
    ...reading.map(({id, title, page, pages}) => ({id, name: title, done: page, all: pages, noun: 'page'})),
  ].sort((a, b) => b.done / b.all - a.done / a.all);

  const finished = [
    [courses.filter(({lessons}) => isFinished(lessons)).length, 'course'],
    [projects.filter(({tasks}) => isFinished(tasks)).length, 'project'],
    [books.filter(book => shelfOf(book) === 'finished').length, 'book'],
  ] as const;
  const finishedText = finished.filter(([total]) => total).map(([total, noun]) => count(total, noun));
  if (!rows.length && !finishedText.length) return null;

  return (
    <PageSection title="How far along" aside="Right now">
      <VStack gap={0}>
        {rows.map(({id, name, done, all, noun}) => (
          <Share key={id} name={name} share={done / all}>
            {formatNumber(done)} of {count(all, noun)}
          </Share>
        ))}
        {finishedText.length > 0 && (
          <Text className="share" color="secondary">
            Finished so far: {finishedText.join(', ')}
          </Text>
        )}
      </VStack>
    </PageSection>
  );
}

/** Every number behind the graphs. */
function Numbers({used, span}: {used: Measure[]; span: Span}) {
  const data = useData();
  const today = useToday();
  const series = used.map(measure => ({measure, points: metric(data, measure, span, today).points}));
  type Row = {from: string; to: string} & Record<string, string>;
  const rows: Row[] = timeline(today, span)
    .map(({from, to}, index) => {
      const row: Row = {from, to};
      for (const {measure, points} of series) row[measure] = inTable(points[index], measure);
      return row;
    })
    .reverse();

  const columns: TableColumn<Row>[] = [
    {
      key: 'from',
      header: {day: 'Day', week: 'Week', month: 'Month'}[span],
      width: proportional(1, {minWidth: 168}),
      renderCell: row => nameOf(row, span, today),
    },
    ...used.map(
      (measure): TableColumn<Row> => ({
        key: measure,
        header: measure === 'minutes' ? 'Minutes' : wording[measure].title,
        align: 'end',
        width: pixel(112),
        renderCell: row => <Text hasTabularNumbers>{row[measure]}</Text>,
      }),
    ),
  ];

  return (
    <Collapsible defaultIsOpen={false} chevronPosition="start" trigger={<Heading level={2}>All the numbers</Heading>}>
      <Table data={rows} columns={columns} idKey="from" />
    </Collapsible>
  );
}

const inTable = ({value}: Point, measure: Measure): string => (value === null ? '' : wording[measure].figure(value));
