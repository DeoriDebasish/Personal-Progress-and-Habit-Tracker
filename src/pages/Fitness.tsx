import {Button} from '@astryxdesign/core/Button';
import {HStack} from '@astryxdesign/core/HStack';
import {Icon} from '@astryxdesign/core/Icon';
import {MoreMenu} from '@astryxdesign/core/MoreMenu';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {pixel, proportional, Table, type TableColumn} from '@astryxdesign/core/Table';
import {Text} from '@astryxdesign/core/Text';
import {VStack} from '@astryxdesign/core/VStack';
import {Plot} from '@lucasmarkes/hairline/react';
import {Plus} from 'lucide-react';
import {useState} from 'react';
import {EmptyPage} from '../components/EmptyPage';
import {useDialog} from '../components/FormDialog';
import {RecentGraph, WeightGraph} from '../components/Graph';
import {PageFrame, PageSection, Tile} from '../components/PageFrame';
import {useConfirm} from '../components/useConfirm';
import {removeSteps, removeWeight, removeWorkout} from '../data/changes';
import {addDays, count, formatDay, formatNumber, plural, relativeDay, weekStart} from '../data/days';
import {change, useData} from '../data/store';
import type {Day, Steps, Weight, Workout} from '../data/types';
import {useToday} from '../data/useToday';
import {StepsDialog, WeightDialog, WorkoutDialog} from '../dialogs/FitnessDialogs';

type View = 'workouts' | 'weight' | 'steps';

const words: Record<View, {tab: string; add: string; title: string; description: string; first: string}> = {
  workouts: {
    tab: 'Workouts',
    add: 'Log workout',
    title: 'No workouts yet',
    description: 'Log what you did and for how long. Your minutes add up week by week.',
    first: 'Log a workout',
  },
  weight: {
    tab: 'Weight',
    add: 'Log weight',
    title: 'No weight logged yet',
    description: 'Log your weight now and then to see how it moves.',
    first: 'Log your weight',
  },
  steps: {
    tab: 'Steps',
    add: 'Log steps',
    title: 'No steps logged yet',
    description: 'Copy the day’s total from your phone or watch.',
    first: 'Log your steps',
  },
};
const views = Object.keys(words) as View[];

export function Fitness() {
  const {workouts, weights, steps} = useData();
  const [view, setView] = useState<View>('workouts');
  const workout = useDialog<Workout>();
  const weight = useDialog();
  const step = useDialog();

  const {add, title, description, first} = words[view];
  const dialog = {workouts: workout, weight, steps: step}[view];
  const isEmpty = !{workouts, weight: weights, steps}[view].length;

  const today = useToday();
  const thisWeek = workouts.filter(({date}) => date >= weekStart(today));
  const thisMonth = workouts.filter(({date}) => date > addDays(today, -30));
  const facts = [
    {value: formatNumber(thisWeek.length), label: `${plural(thisWeek.length, 'workout')} this week`},
    {value: formatNumber(thisMonth.reduce((sum, {minutes}) => sum + minutes, 0)), label: 'minutes in 30 days'},
  ];
  const latest = {weight: weights.at(-1), steps: steps.at(-1)};
  const line = {
    workouts: `${count(thisWeek.reduce((sum, {minutes}) => sum + minutes, 0), 'minute')} this week`,
    weight: latest.weight && `${formatNumber(latest.weight.kg)} kg, ${relativeDay(latest.weight.date, today).toLowerCase()}`,
    steps: latest.steps && `${count(latest.steps.count, 'step')} ${relativeDay(latest.steps.date, today).toLowerCase()}`,
  }[view];

  return (
    <>
      <PageFrame
        name="fitness"
        line={isEmpty || !line ? 'Minutes that add up' : line}
        facts={workouts.length ? facts : []}
        actions={
          !isEmpty && (
            <Button label={add} size="lg" variant="cloud" icon={<Icon icon={Plus} />} onClick={() => dialog.open()} />
          )
        }>
        <PageSection
          title={words[view].tab}
          aside={
            <SegmentedControl label="What to show" value={view} onChange={value => setView(value as View)}>
              {views.map(name => (
                <SegmentedControlItem key={name} value={name} label={words[name].tab} />
              ))}
            </SegmentedControl>
          }>
          {isEmpty ? (
            <EmptyPage
              figure={Plot}
              title={title}
              description={description}
              actions={<Button label={first} variant="primary" onClick={() => dialog.open()} />}
            />
          ) : (
            {
              workouts: <RecentGraph measure="minutes" isLarge />,
              weight: (
                <Tile area="fitness" title="Your weight each time you logged it" aside="Last 6 months">
                  <WeightGraph days={182} isLarge />
                </Tile>
              ),
              steps: <RecentGraph measure="steps" span="day" isLarge />,
            }[view]
          )}
        </PageSection>
        {!isEmpty && {workouts: <WorkoutsLog onEdit={workout.open} />, weight: <WeightLog />, steps: <StepsLog />}[view]}
      </PageFrame>
      <WorkoutDialog isOpen={workout.isOpen} onClose={workout.close} workout={workout.subject} />
      <WeightDialog isOpen={weight.isOpen} onClose={weight.close} />
      <StepsDialog isOpen={step.isOpen} onClose={step.close} />
    </>
  );
}

const SHOWN_AT_FIRST = 10;

/** Everything you logged, the newest first. */
function Log<T extends Record<string, unknown>>({
  entries,
  columns,
  idKey,
}: {
  entries: T[];
  columns: TableColumn<T>[];
  idKey: keyof T & string;
}) {
  const [showsAll, setShowsAll] = useState(false);
  const newest = entries.toReversed();
  return (
    <PageSection title="Everything you logged">
      <Table data={showsAll ? newest : newest.slice(0, SHOWN_AT_FIRST)} columns={columns} idKey={idKey} />
      {entries.length > SHOWN_AT_FIRST && !showsAll && (
        <HStack>
          <Button size="sm" label={`Show all ${formatNumber(entries.length)}`} onClick={() => setShowsAll(true)} />
        </HStack>
      )}
    </PageSection>
  );
}

function WorkoutsLog({onEdit}: {onEdit: (workout: Workout) => void}) {
  const {workouts} = useData();
  const today = useToday();
  const confirm = useConfirm();

  const columns: TableColumn<Workout>[] = [
    dateColumn(today, pixel(150)),
    {
      key: 'type',
      header: 'Workout',
      width: proportional(1, {minWidth: 160}),
      renderCell: ({type, note}) => (
        <VStack gap={0}>
          <Text className="cell-title">{type}</Text>
          {note && <Text color="secondary">{note}</Text>}
        </VStack>
      ),
    },
    {
      key: 'minutes',
      header: 'Minutes',
      align: 'end',
      width: pixel(100),
      renderCell: ({minutes}) => <Text hasTabularNumbers>{formatNumber(minutes)}</Text>,
    },
    {
      key: 'menu',
      header: '',
      align: 'end',
      width: pixel(56),
      renderCell: workout => (
        <MoreMenu
          label={`Options for ${workout.type}, ${formatDay(workout.date)}`}
          size="sm"
          alignment="end"
          items={[
            {label: 'Edit', onClick: () => onEdit(workout)},
            {type: 'divider'},
            {
              label: 'Delete',
              onClick: () =>
                confirm.ask({
                  title: 'Delete this workout?',
                  description: `${workout.type}, ${formatNumber(workout.minutes)} min on ${formatDay(workout.date, 'long')}.`,
                  actionLabel: 'Delete workout',
                  onConfirm: () => change(removeWorkout(workout.id)),
                }),
            },
          ]}
        />
      ),
    },
  ];

  return (
    <>
      <Log entries={workouts} columns={columns} idKey="id" />
      {confirm.element}
    </>
  );
}

function WeightLog() {
  const {weights} = useData();
  const today = useToday();
  const confirm = useConfirm();

  const columns: TableColumn<Weight>[] = [
    dateColumn(today),
    {
      key: 'kg',
      header: 'Weight',
      align: 'end',
      width: pixel(120),
      renderCell: ({kg}) => <Text hasTabularNumbers>{kg.toFixed(1)} kg</Text>,
    },
    deleteColumn('weight', ({date}) =>
      confirm.ask({
        title: 'Delete this weight?',
        description: `The weight you logged on ${formatDay(date, 'long')}.`,
        actionLabel: 'Delete weight',
        onConfirm: () => change(removeWeight(date)),
      }),
    ),
  ];

  return (
    <>
      <Log entries={weights} columns={columns} idKey="date" />
      {confirm.element}
    </>
  );
}

function StepsLog() {
  const {steps} = useData();
  const today = useToday();
  const confirm = useConfirm();

  const columns: TableColumn<Steps>[] = [
    dateColumn(today),
    {
      key: 'count',
      header: 'Steps',
      align: 'end',
      width: pixel(120),
      renderCell: ({count}) => <Text hasTabularNumbers>{formatNumber(count)}</Text>,
    },
    deleteColumn('steps', ({date}) =>
      confirm.ask({
        title: 'Delete these steps?',
        description: `The steps you logged on ${formatDay(date, 'long')}.`,
        actionLabel: 'Delete steps',
        onConfirm: () => change(removeSteps(date)),
      }),
    ),
  ];

  return (
    <>
      <Log entries={steps} columns={columns} idKey="date" />
      {confirm.element}
    </>
  );
}

const dateColumn = <T extends {date: Day}>(today: Day, width: TableColumn<T>['width'] = proportional(1)): TableColumn<T> => ({
  key: 'date',
  header: 'Date',
  width,
  renderCell: ({date}) => relativeDay(date, today),
});

const deleteColumn = <T extends {date: Day}>(noun: string, onDelete: (entry: T) => void): TableColumn<T> => ({
  key: 'menu',
  header: '',
  align: 'end',
  width: pixel(56),
  renderCell: entry => (
    <MoreMenu
      label={`Options for ${noun}, ${formatDay(entry.date)}`}
      size="sm"
      alignment="end"
      items={[{label: 'Delete', onClick: () => onDelete(entry)}]}
    />
  ),
});
