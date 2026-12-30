import type {AppData, Book, Course, Day, Habit, Lesson, Project, Steps, Task, Weight, Workout} from './types';

/**
 * Every edit is a pure function from the old data to the new data. The store
 * replays them on top of newer data when another device saved first, so ids and
 * dates are decided by the caller, never in here.
 *
 * Making a change twice has to be the same as making it once. A phone can lose
 * its connection before it hears that the first try arrived.
 */
type Edit = (data: AppData) => AppData;

/** The name of a change and what it was made with. */
export type Call = [name: string, ...args: unknown[]];

/** An edit that knows how it was made, so that a phone can keep it and make it again later. */
export type Change = Edit & {readonly call: Call};

const makers = new Map<string, (...args: any[]) => Change>();

/** Phones keep changes under these names. Renaming one loses whatever a phone has not sent yet. */
function named<Args extends unknown[]>(name: string, make: (...args: Args) => Edit): (...args: Args) => Change {
  const create = (...args: Args): Change => {
    const call: Call = [name, ...args];
    return Object.assign((data: AppData) => make(...args)(data), {call});
  };
  makers.set(name, create);
  return create;
}

/** Makes a change again from its call. */
export const fromCall = ([name, ...args]: Call): Change | undefined => makers.get(name)?.(...args);

export const newId = (): string => crypto.randomUUID().slice(0, 8);

function update<T extends {id: string}>(items: T[], id: string, change: (item: T) => T): T[] {
  return items.map(item => (item.id === id ? change(item) : item));
}

function without<T extends {id: string}>(items: T[], id: string): T[] {
  return items.filter(item => item.id !== id);
}

/** Adds it at the end, unless it is there already. */
function plus<T extends {id: string}>(items: T[], item: T): T[] {
  return items.some(({id}) => id === item.id) ? items : [...items, item];
}

/** One entry per day, oldest first. */
function onDay<T extends {date: Day}>(items: T[], entry: T): T[] {
  return [...items.filter(item => item.date !== entry.date), entry].sort(byDate);
}

const byDate = (a: {date: Day}, b: {date: Day}) => a.date.localeCompare(b.date);

// Habits

export const saveHabit = named('saveHabit', (habit: Pick<Habit, 'id' | 'name' | 'days'>) => data => ({
  ...data,
  habits: data.habits.some(({id}) => id === habit.id)
    ? update(data.habits, habit.id, old => ({...old, ...habit}))
    : [...data.habits, {...habit, doneOn: []}],
}));

export const removeHabit = named('removeHabit', (id: string) => data => ({
  ...data,
  habits: without(data.habits, id),
}));

export const setHabitDone = named('setHabitDone', (id: string, day: Day, isDone: boolean) => data => ({
  ...data,
  habits: update(data.habits, id, habit => {
    const others = habit.doneOn.filter(date => date !== day);
    return {...habit, doneOn: isDone ? [...others, day].sort() : others};
  }),
}));

// Study

export const addCourse = named('addCourse', (course: Course) => data => ({
  ...data,
  courses: plus(data.courses, course),
}));

export const renameCourse = named('renameCourse', (id: string, name: string) => data => ({
  ...data,
  courses: update(data.courses, id, course => ({...course, name})),
}));

export const removeCourse = named('removeCourse', (id: string) => data => ({
  ...data,
  courses: without(data.courses, id),
}));

const editLessons = (data: AppData, courseId: string, change: (lessons: Lesson[]) => Lesson[]): AppData => ({
  ...data,
  courses: update(data.courses, courseId, course => ({...course, lessons: change(course.lessons)})),
});

export const addLesson = named(
  'addLesson',
  (courseId: string, lesson: Lesson) => data => editLessons(data, courseId, lessons => plus(lessons, lesson)),
);

export const setLessonDone = named(
  'setLessonDone',
  (courseId: string, lessonId: string, doneOn: Day | null) => data =>
    editLessons(data, courseId, lessons => update(lessons, lessonId, lesson => ({...lesson, doneOn}))),
);

export const removeLesson = named(
  'removeLesson',
  (courseId: string, lessonId: string) => data => editLessons(data, courseId, lessons => without(lessons, lessonId)),
);

// Fitness

export const saveWorkout = named('saveWorkout', (workout: Workout) => data => ({
  ...data,
  workouts: [...without(data.workouts, workout.id), workout].sort(byDate),
}));

export const removeWorkout = named('removeWorkout', (id: string) => data => ({
  ...data,
  workouts: without(data.workouts, id),
}));

export const saveWeight = named('saveWeight', (weight: Weight) => data => ({
  ...data,
  weights: onDay(data.weights, weight),
}));

export const removeWeight = named('removeWeight', (date: Day) => data => ({
  ...data,
  weights: data.weights.filter(entry => entry.date !== date),
}));

export const saveSteps = named('saveSteps', (steps: Steps) => data => ({
  ...data,
  steps: onDay(data.steps, steps),
}));

export const removeSteps = named('removeSteps', (date: Day) => data => ({
  ...data,
  steps: data.steps.filter(entry => entry.date !== date),
}));

// Projects

export const addProject = named('addProject', (project: Project) => data => ({
  ...data,
  projects: plus(data.projects, project),
}));

export const renameProject = named('renameProject', (id: string, name: string) => data => ({
  ...data,
  projects: update(data.projects, id, project => ({...project, name})),
}));

export const removeProject = named('removeProject', (id: string) => data => ({
  ...data,
  projects: without(data.projects, id),
}));

const editTasks = (data: AppData, projectId: string, change: (tasks: Task[]) => Task[]): AppData => ({
  ...data,
  projects: update(data.projects, projectId, project => ({...project, tasks: change(project.tasks)})),
});

export const addTask = named(
  'addTask',
  (projectId: string, task: Task) => data => editTasks(data, projectId, tasks => plus(tasks, task)),
);

export const setTaskDone = named(
  'setTaskDone',
  (projectId: string, taskId: string, doneOn: Day | null) => data =>
    editTasks(data, projectId, tasks => update(tasks, taskId, task => ({...task, doneOn}))),
);

export const removeTask = named(
  'removeTask',
  (projectId: string, taskId: string) => data => editTasks(data, projectId, tasks => without(tasks, taskId)),
);

// Books

export const saveBook = named(
  'saveBook',
  (book: Pick<Book, 'id' | 'title' | 'author' | 'pages'>, startedOn: Day | null = null) => data => ({
    ...data,
    books: data.books.some(({id}) => id === book.id)
      ? update(data.books, book.id, old => ({
          ...old,
          ...book,
          page: old.finishedOn ? book.pages : Math.min(old.page, book.pages),
        }))
      : [...data.books, {...book, page: 0, startedOn, finishedOn: null, log: []}],
  }),
);

export const removeBook = named('removeBook', (id: string) => data => ({
  ...data,
  books: without(data.books, id),
}));

export const startBook = named('startBook', (id: string, day: Day) => data => ({
  ...data,
  books: update(data.books, id, book => ({...book, startedOn: day})),
}));

/** Moves the bookmark and credits the pages to that day. Reaching the last page finishes the book. */
export const setBookPage = named('setBookPage', (id: string, page: number, day: Day) => data => ({
  ...data,
  books: update(data.books, id, book => {
    const reached = Math.min(Math.max(0, Math.round(page)), book.pages);
    const alreadyRead = book.log.find(entry => entry.date === day)?.pages ?? 0;
    const read = Math.max(0, alreadyRead + reached - book.page);
    const otherDays = book.log.filter(entry => entry.date !== day);
    return {
      ...book,
      page: reached,
      startedOn: book.startedOn ?? day,
      finishedOn: reached === book.pages ? (book.finishedOn ?? day) : null,
      log: read > 0 ? [...otherDays, {date: day, pages: read}].sort(byDate) : otherDays,
    };
  }),
}));
