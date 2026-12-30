import {describe, expect, it} from 'vitest';
import * as changes from './changes';
import {addDays, count, daysBetween, lastDays, relativeDay, toDay, weekdayOf, weekStart} from './days';
import {finishedOn, lastThirty, shelfOf, squares, streak, tasksToday} from './insights';
import {type AppData, emptyData, type Habit, type Weekday} from './types';

const today = '2026-12-29'; // a Tuesday
const everyDay: Weekday[] = [1, 2, 3, 4, 5, 6, 7];
const habit = (doneOn: string[], days = everyDay): Habit => ({id: 'h', name: 'Read', days, doneOn});
const apply = (data: AppData, ...list: changes.Change[]) => list.reduce((result, change) => change(result), data);

describe('days', () => {
  it('uses the local date just after and just before midnight', () => {
    expect(toDay(new Date(2026, 11, 29, 0, 10))).toBe('2026-12-29');
    expect(toDay(new Date(2026, 11, 29, 23, 50))).toBe('2026-12-29');
  });

  it('moves across months, years and leap days', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2028-02-28', 1)).toBe('2028-02-29');
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28');
  });

  it('counts whole days through a clock change', () => {
    expect(daysBetween('2026-03-01', '2026-04-01')).toBe(31);
    expect(daysBetween('2026-10-01', '2026-11-30')).toBe(60);
  });

  it('starts weeks on Monday', () => {
    expect(weekdayOf(today)).toBe(2);
    expect(weekStart(today)).toBe('2026-12-28');
    expect(weekStart('2027-01-03')).toBe('2026-12-28');
    expect(weekStart('2026-12-28')).toBe('2026-12-28');
  });

  it('lists days oldest first and ends on the last one', () => {
    expect(lastDays(today, 3)).toEqual(['2026-12-27', '2026-12-28', '2026-12-29']);
  });

  it('names nearby days and writes one or many', () => {
    expect(relativeDay(today, today)).toBe('Today');
    expect(relativeDay('2026-12-28', today)).toBe('Yesterday');
    expect(relativeDay('2026-12-30', today)).toBe('Tomorrow');
    expect(count(1, 'lesson')).toBe('1 lesson');
    expect(count(0, 'lesson')).toBe('0 lessons');
  });
});

describe('streak', () => {
  it('is zero when nothing was done', () => {
    expect(streak(habit([]), today)).toBe(0);
  });

  it('counts back from today', () => {
    expect(streak(habit(['2026-12-27', '2026-12-28', '2026-12-29']), today)).toBe(3);
  });

  it('is not broken by today until the day is over', () => {
    expect(streak(habit(['2026-12-27', '2026-12-28']), today)).toBe(2);
  });

  it('is broken by a missed planned day', () => {
    expect(streak(habit(['2026-12-25', '2026-12-26', '2026-12-28']), today)).toBe(1);
    expect(streak(habit(['2026-12-20']), today)).toBe(0);
  });

  it('skips days that were not planned', () => {
    // Monday, Wednesday and Friday only.
    expect(streak(habit(['2026-12-23', '2026-12-25', '2026-12-28'], [1, 3, 5]), today)).toBe(3);
  });
});

describe('last 30 days', () => {
  it('starts at the first time a habit was done and leaves out an open today', () => {
    expect(lastThirty(habit(['2026-12-25', '2026-12-27']), today)).toEqual({done: 2, planned: 4});
  });

  it('looks back 30 days at most', () => {
    expect(lastThirty(habit(['2026-10-01', '2026-12-29']), today)).toEqual({done: 1, planned: 30});
  });
});

describe('changes', () => {
  it('ticks a habit once however often it is applied', () => {
    const start = apply(emptyData, changes.saveHabit({id: 'h', name: 'Read', days: everyDay}));
    const tick = changes.setHabitDone('h', today, true);
    expect(apply(start, tick, tick).habits[0].doneOn).toEqual([today]);
    expect(apply(start, tick, changes.setHabitDone('h', today, false)).habits[0].doneOn).toEqual([]);
  });

  it('keeps the history when a habit is edited', () => {
    const start = {...emptyData, habits: [habit([today])]};
    const edited = apply(start, changes.saveHabit({id: 'h', name: 'Read more', days: [1]}));
    expect(edited.habits).toEqual([{id: 'h', name: 'Read more', days: [1], doneOn: [today]}]);
  });

  it('keeps one weight per day, in date order', () => {
    const data = apply(
      emptyData,
      changes.saveWeight({date: today, kg: 70}),
      changes.saveWeight({date: '2026-12-20', kg: 71}),
      changes.saveWeight({date: today, kg: 69.5}),
    );
    expect(data.weights).toEqual([{date: '2026-12-20', kg: 71}, {date: today, kg: 69.5}]);
  });

  /** One of every change there is, made with what the dialogs would give it. */
  const one: Record<Exclude<keyof typeof changes, 'newId' | 'fromCall'>, changes.Change> = {
    saveHabit: changes.saveHabit({id: 'new', name: 'Walk', days: [1]}),
    removeHabit: changes.removeHabit('h'),
    setHabitDone: changes.setHabitDone('h', today, true),
    addCourse: changes.addCourse({id: 'new', name: 'Piano', lessons: []}),
    renameCourse: changes.renameCourse('c', 'Italian'),
    removeCourse: changes.removeCourse('c'),
    addLesson: changes.addLesson('c', {id: 'new', name: 'Lesson 2', doneOn: null}),
    setLessonDone: changes.setLessonDone('c', 'l', today),
    removeLesson: changes.removeLesson('c', 'l'),
    saveWorkout: changes.saveWorkout({id: 'new', date: today, type: 'Run', minutes: 20, note: ''}),
    removeWorkout: changes.removeWorkout('w'),
    saveWeight: changes.saveWeight({date: today, kg: 70}),
    removeWeight: changes.removeWeight('2026-12-01'),
    saveSteps: changes.saveSteps({date: today, count: 4000}),
    removeSteps: changes.removeSteps('2026-12-01'),
    addProject: changes.addProject({id: 'new', name: 'Shed', tasks: []}),
    renameProject: changes.renameProject('p', 'Garden'),
    removeProject: changes.removeProject('p'),
    addTask: changes.addTask('p', {id: 'new', name: 'Sand it', due: null, doneOn: null}),
    setTaskDone: changes.setTaskDone('p', 't', today),
    removeTask: changes.removeTask('p', 't'),
    saveBook: changes.saveBook({id: 'new', title: 'Emma', author: '', pages: 300}, today),
    removeBook: changes.removeBook('b'),
    startBook: changes.startBook('b', today),
    setBookPage: changes.setBookPage('b', 80, today),
  };
  const full: AppData = {
    version: 1,
    habits: [habit(['2026-12-01'])],
    courses: [{id: 'c', name: 'Spanish', lessons: [{id: 'l', name: 'Lesson 1', doneOn: null}]}],
    workouts: [{id: 'w', date: '2026-12-01', type: 'Swim', minutes: 30, note: ''}],
    weights: [{date: '2026-12-01', kg: 71}],
    steps: [{date: '2026-12-01', count: 900}],
    projects: [{id: 'p', name: 'Shelf', tasks: [{id: 't', name: 'Measure', due: null, doneOn: null}]}],
    books: [{id: 'b', title: 'Dune', author: '', pages: 400, page: 50, startedOn: null, finishedOn: null, log: [{date: '2026-12-01', pages: 50}]}],
  };

  it.each(Object.entries(one))('is the same twice as once, and after a phone has kept it: %s', (name, change) => {
    const once = change(full);
    expect(once).not.toEqual(full);
    expect(change(once)).toEqual(once);
    const kept = JSON.parse(JSON.stringify(change.call));
    expect(kept[0]).toBe(name);
    expect(changes.fromCall(kept)!(full)).toEqual(once);
  });

  it('skips a kept change that this version does not know', () => {
    expect(changes.fromCall(['somethingElse', 1])).toBeUndefined();
  });

  it('never changes the data it was given', () => {
    const frozen = Object.freeze({...emptyData, habits: Object.freeze([habit([])]) as unknown as Habit[]});
    expect(() => apply(frozen, changes.setHabitDone('h', today, true))).not.toThrow();
    expect(frozen.habits[0].doneOn).toEqual([]);
  });
});

describe('books', () => {
  const start = apply(emptyData, changes.saveBook({id: 'b', title: 'Dune', author: 'Frank Herbert', pages: 400}));

  it('credits pages to the day they were read', () => {
    const data = apply(
      start,
      changes.setBookPage('b', 40, '2026-12-28'),
      changes.setBookPage('b', 55, today),
      changes.setBookPage('b', 70, today),
    );
    expect(data.books[0]).toMatchObject({page: 70, startedOn: '2026-12-28', finishedOn: null});
    expect(data.books[0].log).toEqual([{date: '2026-12-28', pages: 40}, {date: today, pages: 30}]);
  });

  it('takes pages back when the bookmark is corrected', () => {
    const data = apply(start, changes.setBookPage('b', 80, today), changes.setBookPage('b', 30, today));
    expect(data.books[0].log).toEqual([{date: today, pages: 30}]);
  });

  it('finishes on the last page and goes back to reading when that is undone', () => {
    const finished = apply(start, changes.setBookPage('b', 9999, today));
    expect(finished.books[0]).toMatchObject({page: 400, finishedOn: today});
    expect(shelfOf(finished.books[0])).toBe('finished');
    expect(shelfOf(apply(finished, changes.setBookPage('b', 390, today)).books[0])).toBe('reading');
    expect(shelfOf(start.books[0])).toBe('waiting');
  });

  it('stays finished when the page count is corrected', () => {
    const data = apply(
      start,
      changes.setBookPage('b', 400, today),
      changes.saveBook({id: 'b', title: 'Dune', author: 'Frank Herbert', pages: 412}),
    );
    expect(data.books[0]).toMatchObject({page: 412, pages: 412, finishedOn: today});
  });
});

describe('projects', () => {
  const task = (id: string, due: string | null, doneOn: string | null = null) => ({id, name: id, due, doneOn});

  it('lists tasks by due date, undated ones last, and keeps the ones ticked today', () => {
    const data = {
      ...emptyData,
      projects: [
        {id: 'p', name: 'Shelf', tasks: [task('later', '2027-01-09'), task('whenever', null)]},
        {id: 'q', name: 'Garden', tasks: [task('overdue', '2026-12-01'), task('done today', '2026-12-30', today), task('done before', null, '2026-12-02')]},
      ],
    };
    expect(tasksToday(data, today).map(({task}) => task.id)).toEqual(['overdue', 'done today', 'later', 'whenever']);
  });

  it('knows when everything in a list was finished', () => {
    expect(finishedOn([task('a', null, '2026-12-03'), task('b', null, '2026-12-01')])).toBe('2026-12-03');
    expect(finishedOn([task('a', null, today), task('b', null)])).toBeNull();
    expect(finishedOn([])).toBeNull();
  });
});

describe('squares', () => {
  it('fills with how much was done that day', () => {
    const data: AppData = {
      ...emptyData,
      habits: [habit([today]), {...habit([]), id: 'h2'}],
      courses: [{id: 'c', name: 'Spanish', lessons: [{id: 'l', name: 'Lesson 1', doneOn: today}]}],
      workouts: [{id: 'w', date: today, type: 'Run', minutes: 60, note: ''}],
      steps: [{date: '2026-12-28', count: 8200}],
      books: [{id: 'b', title: 'Dune', author: '', pages: 400, page: 12, startedOn: today, finishedOn: null, log: [{date: today, pages: 12}]}],
    };
    const result = squares(data, ['2026-12-28', today]);
    expect(result.habits).toEqual([{level: 0, text: 'nothing logged'}, {level: 2, text: '1 of 2 done'}]);
    expect(result.study[1]).toEqual({level: 2, text: '1 lesson'});
    expect(result.fitness).toEqual([{level: 3, text: '8,200 steps'}, {level: 4, text: '60 min'}]);
    expect(result.projects[1].level).toBe(0);
    expect(result.books[1]).toEqual({level: 2, text: '12 pages'});
  });
});
