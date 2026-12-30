import {Button} from '@astryxdesign/core/Button';
import {Center} from '@astryxdesign/core/Center';
import {CheckboxInput} from '@astryxdesign/core/CheckboxInput';
import {HStack} from '@astryxdesign/core/HStack';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {MoreMenu} from '@astryxdesign/core/MoreMenu';
import {pixel, proportional, Table, type TableColumn} from '@astryxdesign/core/Table';
import {Text} from '@astryxdesign/core/Text';
import {VStack} from '@astryxdesign/core/VStack';
import {Terrain} from '@lucasmarkes/hairline/react';
import {Plus} from 'lucide-react';
import {useState} from 'react';
import {EmptyPage} from '../components/EmptyPage';
import {useDialog} from '../components/FormDialog';
import {RecentGraph} from '../components/Graph';
import {PageFrame, PageSection} from '../components/PageFrame';
import {Meta} from '../components/TickRow';
import {useConfirm} from '../components/useConfirm';
import {removeHabit, setHabitDone} from '../data/changes';
import {addDays, count, formatDay, formatNumber, plural, weekDays, weekStart} from '../data/days';
import {isPlanned, lastThirty, longestStreak, streak} from '../data/insights';
import {change, useData} from '../data/store';
import type {Habit} from '../data/types';
import {useToday} from '../data/useToday';
import {HabitDialog, weekdayNames} from '../dialogs/HabitDialog';

const plan = ({days}: Habit): string => {
  if (days.length === 7) return 'Every day';
  if (days.join() === '1,2,3,4,5') return 'Weekdays';
  if (days.join() === '6,7') return 'Weekends';
  return days.map(day => weekdayNames[day]).join(', ');
};

export function Habits() {
  const {habits} = useData();
  const today = useToday();
  const [weeksBack, setWeeksBack] = useState(0);
  const dialog = useDialog<Habit>();
  const confirm = useConfirm();

  const monday = addDays(weekStart(today), -7 * weeksBack);
  const days = weekDays(monday);

  const planned = habits.filter(habit => isPlanned(habit, today) || habit.doneOn.includes(today));
  const done = planned.filter(({doneOn}) => doneOn.includes(today)).length;
  const run = Math.max(0, ...habits.map(habit => streak(habit, today)));
  const best = Math.max(0, ...habits.map(habit => longestStreak(habit, today)));
  const facts = [
    {value: formatNumber(run), label: `${plural(run, 'day')} in a row right now`},
    {value: formatNumber(best), label: `${plural(best, 'day')}, your best run ever`},
  ];

  const columns: TableColumn<Habit>[] = [
    {
      key: 'name',
      header: 'Habit',
      width: proportional(1, {minWidth: 180}),
      renderCell: habit => (
        <VStack gap={0}>
          <Text className="cell-title">{habit.name}</Text>
          <Text color="secondary">{plan(habit)}</Text>
        </VStack>
      ),
    },
    ...days.map(
      (day, index): TableColumn<Habit> => ({
        key: day,
        align: 'center',
        width: pixel(64),
        header: (
          <VStack gap={0} hAlign="center" style={{whiteSpace: 'nowrap'}}>
            <Text className="mono" data-now={day === today || undefined}>
              {weekdayNames[(index + 1) as keyof typeof weekdayNames]}
            </Text>
            <Text className="day-number" data-now={day === today || undefined}>
              {Number(day.slice(8))}
            </Text>
          </VStack>
        ),
        renderCell: habit => {
          const isDone = habit.doneOn.includes(day);
          if (!isDone && !isPlanned(habit, day)) return null;
          return (
            <Center>
              <CheckboxInput
                label={`${habit.name}, ${formatDay(day, 'long')}`}
                isLabelHidden
                value={isDone}
                isDisabled={day > today}
                onChange={checked => change(setHabitDone(habit.id, day, checked))}
              />
            </Center>
          );
        },
      }),
    ),
    {
      key: 'run',
      header: 'In a row',
      align: 'end',
      width: pixel(88),
      renderCell: habit => {
        const run = streak(habit, today);
        return run > 0 && <Text className="cell-title">{formatNumber(run)}</Text>;
      },
    },
    {
      key: 'month',
      header: 'Last 30 days',
      align: 'end',
      width: pixel(116),
      renderCell: habit => {
        const {done, planned} = lastThirty(habit, today);
        return (
          planned > 0 && (
            <Meta>
              {done} of {planned}
            </Meta>
          )
        );
      },
    },
    {
      key: 'menu',
      header: '',
      align: 'end',
      width: pixel(56),
      renderCell: habit => (
        <MoreMenu
          label={`Options for ${habit.name}`}
          size="sm"
          alignment="end"
          items={[
            {label: 'Edit', onClick: () => dialog.open(habit)},
            {type: 'divider'},
            {
              label: 'Delete',
              onClick: () =>
                confirm.ask({
                  title: `Delete ${habit.name}?`,
                  description: habit.doneOn.length
                    ? `The ${count(habit.doneOn.length, 'day')} you ticked will be deleted too.`
                    : 'It has no ticked days yet.',
                  actionLabel: 'Delete habit',
                  onConfirm: () => change(removeHabit(habit.id)),
                }),
            },
          ]}
        />
      ),
    },
  ];

  return (
    <>
      <PageFrame
        name="habits"
        line={!habits.length ? 'Small things, again and again' : planned.length ? `${done} of ${planned.length} kept today` : 'Nothing planned today'}
        facts={habits.length ? facts : []}
        actions={
          habits.length > 0 && (
            <Button label="Add habit" size="lg" variant="cloud" icon={<Icon icon={Plus} />} onClick={() => dialog.open()} />
          )
        }>
        {habits.length === 0 ? (
          <EmptyPage
            figure={Terrain}
            title="No habits yet"
            description="A habit is anything you want to repeat, on every day or only some days of the week."
            actions={<Button label="Add a habit" variant="primary" onClick={() => dialog.open()} />}
          />
        ) : (
          <PageSection
            title={weeksBack === 0 ? 'This week' : `${formatDay(monday)} to ${formatDay(days[6])}`}
            aside={
              <HStack gap={1} vAlign="center">
                {weeksBack > 0 && (
                  <Button size="sm" variant="ghost" label="Back to this week" onClick={() => setWeeksBack(0)} />
                )}
                <IconButton
                  size="sm"
                  variant="ghost"
                  label="Previous week"
                  icon={<Icon icon="chevronLeft" />}
                  onClick={() => setWeeksBack(weeksBack + 1)}
                />
                <IconButton
                  size="sm"
                  variant="ghost"
                  label="Next week"
                  icon={<Icon icon="chevronRight" />}
                  isDisabled={weeksBack === 0}
                  onClick={() => setWeeksBack(weeksBack - 1)}
                />
              </HStack>
            }>
            <Table data={habits} columns={columns} idKey="id" />
          </PageSection>
        )}
        <RecentGraph measure="habits" />
      </PageFrame>
      <HabitDialog isOpen={dialog.isOpen} onClose={dialog.close} habit={dialog.subject} />
      {confirm.element}
    </>
  );
}
