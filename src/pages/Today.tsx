import {Button} from '@astryxdesign/core/Button';
import {HStack} from '@astryxdesign/core/HStack';
import {Icon} from '@astryxdesign/core/Icon';
import {List} from '@astryxdesign/core/List';
import {Text} from '@astryxdesign/core/Text';
import {VStack} from '@astryxdesign/core/VStack';
import {ArrowDown} from 'lucide-react';
import {type ReactNode, useDeferredValue, useEffect, useMemo, useRef} from 'react';
import {ItemDate} from '../components/Checklist';
import {DayLine} from '../components/DayLine';
import {Deck, type DeckCard} from '../components/Deck';
import {useDialog} from '../components/FormDialog';
import {Giant} from '../components/Giant';
import {LogMenu} from '../components/LogMenu';
import {Note} from '../components/Note';
import {Chapter, DateLabel} from '../components/PageFrame';
import {ReadingRow} from '../components/ReadingRow';
import {Statement} from '../components/Statement';
import {Meta, TickRow} from '../components/TickRow';
import {blocks, busyRun, notes} from '../data/blocks';
import {setHabitDone, setLessonDone, setTaskDone} from '../data/changes';
import {count, formatNumber, plural, weekStart} from '../data/days';
import {doneCount, isPlanned, shelfOf, streak, tasksToday} from '../data/insights';
import {headline, inOneLine, todos, weekInParts} from '../data/plan';
import {change, useData} from '../data/store';
import {useToday} from '../data/useToday';
import {DONE_AT_START} from '../demo/progress';
import {BookDialog} from '../dialogs/BookDialog';
import {CourseDialog, ProjectDialog} from '../dialogs/ChecklistDialogs';
import {WorkoutDialog} from '../dialogs/FitnessDialogs';
import {HabitDialog} from '../dialogs/HabitDialog';
import {isDemo} from '../isDemo';
import {useCirclingPlanes} from '../sky/PaperPlanes';
import {Hero} from '../sky/Sky';

const TASKS_SHOWN = 5;
/** A finger that moves up scrolls the page, so there the cards go to the side. */
const HOW_TO = window.matchMedia('(pointer: coarse)').matches ? 'done? swipe it to the right' : 'done? throw it up in the air';
/** What somebody else did already. */
const doneBefore = isDemo ? DONE_AT_START : 0;

/** False until the first page is there. */
let hasOpened = false;

export function Today() {
  // When the tracker opens, the cards come first and the lists a moment later. A phone needs some time to draw them.
  const hasLists = useDeferredValue(true, hasOpened);
  useEffect(() => void (hasOpened = true), []);

  const data = useData();
  const today = useToday();
  const deck = useRef<HTMLDivElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const habit = useDialog();
  const course = useDialog();
  const workout = useDialog();
  const project = useDialog();
  const book = useDialog();

  const isBlank = Object.values(data).every(value => !Array.isArray(value) || value.length === 0);
  const done = useMemo(() => blocks(data).filter(({day}) => day === today), [data, today]);
  const cards = useMemo(() => todos(data, today), [data, today]);
  const day = {done: done.length, left: cards.filter(card => card.isPlanned).length};
  useCirclingPlanes(deck, done);

  const starters: DeckCard[] = [
    starter('habits', 'Habits', 'Something for every day', 'Reading, stretching, a glass of water.', 'Add a habit', habit.open),
    starter('study', 'Study', 'A course to get through', 'Tick off its lessons one by one.', 'Add a course', course.open),
    starter('fitness', 'Fitness', 'A run, a ride, a long walk', 'Your minutes add up week by week.', 'Log a workout', workout.open),
    starter('projects', 'Projects', 'Something big in small steps', 'Split it into tasks and see it shrink.', 'Add a project', project.open),
    starter('books', 'Books', 'The book you are reading', 'Note the page you reach each day.', 'Add a book', book.open),
  ];

  // Every card you finish shows the next fact. Before the first one it says how.
  const facts = notes(data, today);
  const hint = day.done > doneBefore ? facts[day.done % Math.max(1, facts.length)] : cards.length ? HOW_TO : undefined;

  return (
    <>
      <Hero page="today" className="hero-today">
        <div className="hero-text">
          <DateLabel />
          <Giant lines={isBlank ? ['Where to', 'first? Pick', 'a card.'] : headline(day)} />
          <DayLine {...day} />
          <div className="hero-actions">
            <LogMenu label="Log something" variant="cloud" />
            {!isBlank && (
              <Button
                size="lg"
                variant="glass"
                label="All of today"
                endContent={<Icon icon={ArrowDown} />}
                onClick={() => list.current?.scrollIntoView({behavior: 'smooth'})}
              />
            )}
          </div>
        </div>
        <div className="hero-side">
          <Deck ref={deck} cards={isBlank ? starters : cards} today={today}>
            <p>Nothing left for today.</p>
            <p>Everything you did is up here with you.</p>
          </Deck>
          {hint && <Note>{hint}</Note>}
        </div>
        <p className="mono hero-spine" aria-hidden>
          Habits / Study / Fitness / Projects / Books
        </p>
      </Hero>

      {!isBlank && hasLists && (
        <div ref={list} className="page-body chapters">
          <HabitsToday onAdd={() => habit.open()} />
          <StudyToday onAdd={() => course.open()} />
          <FitnessToday onAdd={() => workout.open()} />
          <ProjectsToday onAdd={() => project.open()} />
          <BooksToday onAdd={() => book.open()} />
          <ThisWeek />
        </div>
      )}

      <HabitDialog isOpen={habit.isOpen} onClose={habit.close} />
      <CourseDialog isOpen={course.isOpen} onClose={course.close} />
      <WorkoutDialog isOpen={workout.isOpen} onClose={workout.close} />
      <ProjectDialog isOpen={project.isOpen} onClose={project.close} />
      <BookDialog isOpen={book.isOpen} onClose={book.close} />
    </>
  );
}

const starter = (area: DeckCard['area'], kind: string, title: string, note: string, label: string, open: () => void): DeckCard => ({
  id: `start ${area}`,
  area,
  kind,
  title,
  note,
  isPlanned: false,
  button: {label, onClick: () => open()},
});

/** One line for a part with nothing to do, and the button that changes that. */
function Nothing({text, action}: {text: string; action?: ReactNode}) {
  return (
    <HStack className="nothing" gap={4} hAlign="between" vAlign="center" wrap="wrap">
      <Text type="large" weight="normal" color="secondary">
        {text}
      </Text>
      {action}
    </HStack>
  );
}

interface PartProps {
  onAdd: () => void;
}

function HabitsToday({onAdd}: PartProps) {
  const {habits} = useData();
  const today = useToday();
  const planned = habits.filter(habit => isPlanned(habit, today) || habit.doneOn.includes(today));
  const done = planned.filter(habit => habit.doneOn.includes(today)).length;

  return (
    <Chapter area="habits" place={1} title={planned.length ? [`${done} of ${planned.length}`, 'kept'] : ['No', 'habits today']}>
      {planned.length ? (
        <List className="rows">
          {planned.map(habit => {
            const run = streak(habit, today);
            return (
              <TickRow
                key={habit.id}
                name={habit.name}
                isDone={habit.doneOn.includes(today)}
                onTick={isDone => change(setHabitDone(habit.id, today, isDone))}>
                {run > 1 && <Meta>{formatNumber(run)} in a row</Meta>}
              </TickRow>
            );
          })}
        </List>
      ) : (
        <Nothing
          text={habits.length ? 'Nothing planned for today' : 'Something you want to do again and again'}
          action={!habits.length && <Button label="Add a habit" onClick={onAdd} />}
        />
      )}
    </Chapter>
  );
}

function StudyToday({onAdd}: PartProps) {
  const {courses} = useData();
  const today = useToday();
  // What was ticked today, then the next lesson of each course.
  const rows = courses.flatMap(course => {
    const next = course.lessons.find(lesson => !lesson.doneOn);
    return course.lessons
      .filter(lesson => lesson.doneOn === today || lesson === next)
      .map(lesson => ({course, lesson}));
  });
  const lessons = courses.flatMap(course => course.lessons);

  return (
    <Chapter
      area="study"
      place={2}
      title={lessons.length ? [`${doneCount(lessons)} of ${formatNumber(lessons.length)}`, 'lessons'] : ['No', 'courses yet']}>
      {rows.length ? (
        <List className="rows">
          {rows.map(({course, lesson}) => (
            <TickRow
              key={lesson.id}
              name={lesson.name}
              note={course.name}
              isDone={lesson.doneOn !== null}
              onTick={isDone => change(setLessonDone(course.id, lesson.id, isDone ? today : null))}>
              <Meta>
                {doneCount(course.lessons)} of {formatNumber(course.lessons.length)}
              </Meta>
            </TickRow>
          ))}
        </List>
      ) : (
        <Nothing
          text={courses.length ? 'Every lesson is done' : 'Tick off its lessons as you go'}
          action={<Button label="Add a course" onClick={onAdd} />}
        />
      )}
    </Chapter>
  );
}

function FitnessToday({onAdd}: PartProps) {
  const {workouts} = useData();
  const today = useToday();
  const monday = weekStart(today);
  const thisWeek = workouts.filter(({date}) => date >= monday);
  const minutes = thisWeek.reduce((sum, workout) => sum + workout.minutes, 0);
  const now = workouts.filter(({date}) => date === today);
  return (
    <Chapter area="fitness" place={3} title={[formatNumber(minutes), `${plural(minutes, 'minute')} this week`]}>
      <Nothing
        text={
          now.length
            ? `Today: ${now.map(({type, minutes}) => `${type}, ${formatNumber(minutes)} min`).join('. ')}`
            : thisWeek.length
              ? `${count(thisWeek.length, 'workout')} since Monday, none yet today`
              : 'No workouts yet this week'
        }
        action={<Button label="Log a workout" onClick={onAdd} />}
      />
    </Chapter>
  );
}

function ProjectsToday({onAdd}: PartProps) {
  const data = useData();
  const today = useToday();
  const rows = tasksToday(data, today);
  const open = rows.filter(({task}) => !task.doneOn);
  const shown = rows.filter(row => row.task.doneOn || open.indexOf(row) < TASKS_SHOWN);

  return (
    <Chapter area="projects" place={4} title={open.length ? [formatNumber(open.length), `${plural(open.length, 'task')} to go`] : ['No', 'open tasks']}>
      {shown.length ? (
        <List className="rows">
          {shown.map(({project, task}) => (
            <TickRow
              key={task.id}
              name={task.name}
              note={project.name}
              isDone={task.doneOn !== null}
              onTick={isDone => change(setTaskDone(project.id, task.id, isDone ? today : null))}>
              <ItemDate item={task} today={today} />
            </TickRow>
          ))}
        </List>
      ) : (
        <Nothing
          text={data.projects.length ? 'All your projects are up to date' : 'Something big in small steps'}
          action={<Button label="Add a project" onClick={onAdd} />}
        />
      )}
    </Chapter>
  );
}

function BooksToday({onAdd}: PartProps) {
  const {books} = useData();
  const today = useToday();
  const reading = books.filter(book => shelfOf(book) === 'reading');
  const pages = reading.reduce((sum, {log}) => sum + (log.find(({date}) => date === today)?.pages ?? 0), 0);

  return (
    <Chapter area="books" place={5} title={!reading.length ? ['No', 'book open'] : pages ? [formatNumber(pages), `${plural(pages, 'page')} today`] : ['No', 'pages yet today']}>
      {reading.length ? (
        <VStack className="reading" gap={0}>
          {reading.map(book => (
            <ReadingRow key={book.id} book={book} today={today} />
          ))}
        </VStack>
      ) : (
        <Nothing
          text={books.length ? 'Not reading anything right now' : 'Note the page you reach each day'}
          action={<Button label="Add a book" onClick={onAdd} />}
        />
      )}
    </Chapter>
  );
}

/** The week in one sentence, and the figures that belong to it. */
function ThisWeek() {
  const data = useData();
  const today = useToday();
  const parts = weekInParts(data, today);
  if (!parts.length) return null;

  const all = blocks(data);
  const monday = weekStart(today);
  const thisWeek = all.filter(({day}) => day >= monday).length;
  const run = busyRun(data, today);
  const figures = [
    {value: thisWeek, label: `${plural(thisWeek, 'thing')} done this week`},
    {value: run, label: `${plural(run, 'day')} in a row with something done`},
    {value: Math.max(0, ...data.habits.map(habit => streak(habit, today))), label: 'your longest habit run now'},
    {value: all.length, label: `${plural(all.length, 'thing')} done since you started`},
  ];

  return (
    <section className="this-week">
      <Statement>{`This week you ${inOneLine(parts)}.`}</Statement>
      <dl className="figures">
        {figures.map(({value, label}) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>{formatNumber(value)}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
