/** A calendar day in local time, written as YYYY-MM-DD. */
export type Day = string;

/** 1 is Monday and 7 is Sunday. */
export type Weekday = 1 | 2 | 3 | 4 | 5 | 6 | 7;

export type Habit = {
  id: string;
  name: string;
  /** The weekdays this habit is planned for. */
  days: Weekday[];
  /** Every day it was done, oldest first. */
  doneOn: Day[];
};

export interface Lesson {
  id: string;
  name: string;
  doneOn: Day | null;
}

export interface Course {
  id: string;
  name: string;
  lessons: Lesson[];
}

export type Workout = {
  id: string;
  date: Day;
  type: string;
  minutes: number;
  note: string;
};

/** One reading per day. */
export type Weight = {
  date: Day;
  kg: number;
};

/** One total per day. */
export type Steps = {
  date: Day;
  count: number;
};

export interface Task {
  id: string;
  name: string;
  due: Day | null;
  doneOn: Day | null;
}

export interface Project {
  id: string;
  name: string;
  tasks: Task[];
}

export interface Book {
  id: string;
  title: string;
  author: string;
  pages: number;
  /** The page reached so far. */
  page: number;
  startedOn: Day | null;
  finishedOn: Day | null;
  /** Pages read on each day. */
  log: {date: Day; pages: number}[];
}

/** Everything in the data file. */
export interface AppData {
  version: 1;
  habits: Habit[];
  courses: Course[];
  workouts: Workout[];
  weights: Weight[];
  steps: Steps[];
  projects: Project[];
  books: Book[];
}

export const emptyData: AppData = {
  version: 1,
  habits: [],
  courses: [],
  workouts: [],
  weights: [],
  steps: [],
  projects: [],
  books: [],
};

/** Whether something that was read or received is progress data at all. */
export function isAppData(value: unknown): value is AppData {
  if (typeof value !== 'object' || value === null) return false;
  const data = value as Record<string, unknown>;
  const lists = Object.keys(emptyData).filter(key => key !== 'version');
  return data.version === 1 && lists.every(key => Array.isArray(data[key]));
}

/** What a device sends to save: all of its data, and the version that was based on. */
export function isSaveRequest(body: unknown): body is {rev: string; data: AppData} {
  const request = body as {rev?: unknown; data?: unknown} | null;
  return typeof request?.rev === 'string' && isAppData(request.data);
}
