import {addDays, weekdayOf} from '../data/days';
import type {AppData, Day, Weekday} from '../data/types';

/** So many things are done already when the demo opens, whatever the day. */
export const DONE_AT_START = 5;

/** How many days back the made-up progress goes. */
const LENGTH = 120;

const everyDay: Weekday[] = [1, 2, 3, 4, 5, 6, 7];

interface MadeUpHabit {
  name: string;
  days: Weekday[];
  /** How often it was kept, from 0 to 1. */
  care: number;
  /** So many days ago it was last missed. */
  missed: number;
  isDoneToday?: boolean;
}

/** On every weekday five of them are planned. */
const habits: MadeUpHabit[] = [
  {name: 'Walk before breakfast', days: everyDay, care: 0.97, missed: 29, isDoneToday: true},
  {name: 'Water the plants', days: everyDay, care: 0.9, missed: 8, isDoneToday: true},
  {name: 'Practise guitar for 15 minutes', days: [1, 3, 5, 7], care: 0.8, missed: 23},
  {name: 'Call home', days: [2, 4, 6], care: 0.75, missed: 19},
  {name: 'Write one page', days: everyDay, care: 0.68, missed: 5},
  {name: 'No phone after 10 pm', days: everyDay, care: 0.84, missed: 13},
];

/** Every lesson with how many days ago it was finished. */
const courses: [string, [string, number?][]][] = [
  [
    'Intro to statistics',
    [
      ['Averages and spread', 41],
      ['Reading a histogram', 37],
      ['Probability rules', 32],
      ['Conditional probability', 25],
      ['Random variables', 18],
      ['The normal curve', 10],
      ['Sampling', 1],
      ['Confidence intervals'],
      ['Hypothesis tests'],
      ['Comparing two groups'],
      ['Correlation'],
      ['Simple regression'],
    ],
  ],
  [
    'Spanish A2',
    [
      ['Past tense, regular verbs', 53],
      ['Past tense, irregular verbs', 46],
      ['Food and shopping', 21],
      ['Giving directions', 0],
      ['Describing people'],
      ['Making plans'],
      ['At the doctor'],
      ['Weather and seasons'],
    ],
  ],
  [
    'Touch typing',
    [
      ['Home row', 101],
      ['Top row', 97],
      ['Bottom row', 91],
      ['Numbers', 83],
      ['Punctuation', 76],
    ],
  ],
];

interface MadeUpTask {
  name: string;
  /** Days ago. */
  done?: number;
  /** Days from now. */
  due?: number;
}

const projects: [string, MadeUpTask[]][] = [
  [
    'Repaint the bedroom',
    [
      {name: 'Pick two sample colors', done: 13},
      {name: 'Buy rollers and tape', done: 9},
      {name: 'Fill the nail holes', done: 4},
      {name: 'Sand the window frame', due: -3, done: 1},
      {name: 'First coat', due: 0},
      {name: 'Second coat', due: 4},
      {name: 'Put the furniture back'},
    ],
  ],
  [
    'Move photos off the old laptop',
    [
      {name: 'Copy the 2019 to 2022 folders', done: 6},
      {name: 'Delete duplicates', due: -1, done: 1},
      {name: 'Make a second copy on the drive', due: 8},
      {name: 'Wipe the laptop'},
    ],
  ],
  [
    'Renew passport',
    [
      {name: 'Get photos taken', done: 61},
      {name: 'Fill in the form', done: 59},
      {name: 'Book an appointment', done: 51},
    ],
  ],
];

interface MadeUpBook {
  title: string;
  author: string;
  pages: number;
  /** Days ago, and the pages read on that day. */
  log: [ago: number, pages: number][];
}

const books: MadeUpBook[] = [
  {
    title: 'The Left Hand of Darkness',
    author: 'Ursula K. Le Guin',
    pages: 304,
    log: [[17, 31], [15, 24], [13, 28], [10, 22], [7, 33], [5, 29], [2, 20], [0, 22]],
  },
  {title: 'Thinking in Systems', author: 'Donella Meadows', pages: 240, log: [[4, 36]]},
  {title: 'The Design of Everyday Things', author: 'Don Norman', pages: 368, log: []},
  {title: 'Pachinko', author: 'Min Jin Lee', pages: 490, log: []},
  {title: 'Piranesi', author: 'Susanna Clarke', pages: 272, log: [[49, 52], [44, 60], [40, 48], [36, 60], [31, 52]]},
  {title: 'The Old Man and the Sea', author: 'Ernest Hemingway', pages: 127, log: [[88, 45], [85, 40], [80, 42]]},
];

const workouts: [type: string, minutes: number][] = [
  ['Running', 30],
  ['Strength', 40],
  ['Cycling', 55],
  ['Swimming', 35],
];

/** Between 0 and 1. It looks like chance, but is always the same for the same numbers. */
function luck(what: number, ago: number): number {
  const wave = Math.sin(what * 127.1 + ago * 311.7) * 43758.5453;
  return wave - Math.floor(wave);
}

/** Days ago, oldest first, with so many days between them. */
function every(from: number, least: number, spread: number, what: number): number[] {
  const list: number[] = [];
  for (let ago = from; ago < LENGTH; ago += least + Math.floor(luck(what, ago) * spread)) list.unshift(ago);
  return list;
}

/** The progress of someone who doesn't exist, up to this day. */
export function madeUpProgress(today: Day): AppData {
  let last = 0;
  const id = () => `demo-${++last}`;
  const dayOf = (ago: number): Day => addDays(today, -ago);
  const maybe = (ago?: number): Day | null => (ago === undefined ? null : dayOf(ago));

  const wasKept = ({days, care, missed, isDoneToday}: MadeUpHabit, what: number, ago: number): boolean => {
    if (!ago) return isDoneToday === true;
    if (!days.includes(weekdayOf(dayOf(ago)))) return false;
    return ago < missed || (ago > missed && luck(what, ago) < care);
  };

  return {
    version: 1,
    habits: habits.map((habit, what) => ({
      id: id(),
      name: habit.name,
      days: habit.days,
      doneOn: every(0, 1, 0, 0)
        .filter(ago => wasKept(habit, what + 1, ago))
        .map(dayOf),
    })),
    courses: courses.map(([name, lessons]) => ({
      id: id(),
      name,
      lessons: lessons.map(([name, done]) => ({id: id(), name, doneOn: maybe(done)})),
    })),
    workouts: every(0, 2, 3, 11).map(ago => {
      const [type, minutes] = workouts[Math.floor(luck(12, ago) * workouts.length)];
      return {id: id(), date: dayOf(ago), type, minutes: minutes + 5 * Math.floor(luck(13, ago) * 4), note: ''};
    }),
    weights: every(3, 5, 3, 21).map(ago => ({
      date: dayOf(ago),
      kg: Math.round((71.3 + (ago / LENGTH) * 3.4 + luck(22, ago) * 0.5) * 10) / 10,
    })),
    steps: every(1, 1, 3, 31).map(ago => ({date: dayOf(ago), count: 4600 + Math.round(luck(32, ago) * 7200)})),
    projects: projects.map(([name, tasks]) => ({
      id: id(),
      name,
      tasks: tasks.map(({name, due, done}) => ({
        id: id(),
        name,
        due: due === undefined ? null : dayOf(-due),
        doneOn: maybe(done),
      })),
    })),
    books: books.map(({title, author, pages, log}) => {
      const page = log.reduce((sum, [, read]) => sum + read, 0);
      return {
        id: id(),
        title,
        author,
        pages,
        page,
        startedOn: maybe(log[0]?.[0]),
        finishedOn: page === pages ? maybe(log.at(-1)?.[0]) : null,
        log: log.map(([ago, pages]) => ({date: dayOf(ago), pages})),
      };
    }),
  };
}
