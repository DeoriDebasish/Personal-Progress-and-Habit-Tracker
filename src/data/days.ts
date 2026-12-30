import type {Day, Weekday} from './types';

/**
 * Days are plain YYYY-MM-DD strings in local time. They never go through
 * toISOString, which would shift the day for anyone not on UTC.
 */
export function toDay(date: Date): Day {
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${month}-${day}`;
}

/** Noon keeps the date safe from daylight saving changes. */
export function toDate(day: Day): Date {
  const [year, month, date] = day.split('-').map(Number);
  return new Date(year, month - 1, date, 12);
}

export function addDays(day: Day, count: number): Day {
  const date = toDate(day);
  date.setDate(date.getDate() + count);
  return toDay(date);
}

export function daysBetween(from: Day, to: Day): number {
  return Math.round((toDate(to).getTime() - toDate(from).getTime()) / 86_400_000);
}

export function weekdayOf(day: Day): Weekday {
  return (toDate(day).getDay() || 7) as Weekday;
}

/** The Monday of the week that holds this day. */
export function weekStart(day: Day): Day {
  return addDays(day, 1 - weekdayOf(day));
}

/** Consecutive days, oldest first, ending with `end`. */
export function lastDays(end: Day, count: number): Day[] {
  return Array.from({length: count}, (_, index) => addDays(end, index - count + 1));
}

/** The seven days of a week, from its Monday. */
export function weekDays(monday: Day): Day[] {
  return Array.from({length: 7}, (_, index) => addDays(monday, index));
}

/** English text, in the order the reader's own region uses for dates. */
const locale =
  typeof navigator !== 'undefined' && navigator.language?.startsWith('en') ? navigator.language : 'en';

const formats = {
  long: new Intl.DateTimeFormat(locale, {weekday: 'long', month: 'long', day: 'numeric'}),
  medium: new Intl.DateTimeFormat(locale, {weekday: 'short', month: 'short', day: 'numeric'}),
  short: new Intl.DateTimeFormat(locale, {month: 'short', day: 'numeric'}),
  weekday: new Intl.DateTimeFormat(locale, {weekday: 'long'}),
  date: new Intl.DateTimeFormat(locale, {month: 'long', day: 'numeric'}),
  year: new Intl.DateTimeFormat(locale, {month: 'short', day: 'numeric', year: 'numeric'}),
  month: new Intl.DateTimeFormat(locale, {month: 'short'}),
  monthYear: new Intl.DateTimeFormat(locale, {month: 'long', year: 'numeric'}),
};

export function formatDay(day: Day, style: keyof typeof formats = 'short'): string {
  return formats[style].format(toDate(day));
}

const time = new Intl.DateTimeFormat(locale, {hour: 'numeric', minute: '2-digit'});
/** The time of day of a moment, in milliseconds. */
export const formatTime = (moment: number): string => time.format(moment);

/** "Today", "Yesterday", or a short date. The year shows once it is not this one. */
export function relativeDay(day: Day, today: Day): string {
  const distance = daysBetween(day, today);
  if (distance === 0) return 'Today';
  if (distance === 1) return 'Yesterday';
  if (distance === -1) return 'Tomorrow';
  return formatDay(day, day.slice(0, 4) === today.slice(0, 4) ? 'medium' : 'year');
}

const numbers = new Intl.NumberFormat(locale);
export const formatNumber = (value: number): string => numbers.format(value);

/** "lesson" for 1, "lessons" for any other number. */
export const plural = (value: number, one: string): string => (value === 1 ? one : `${one}s`);

/** "1 lesson", "2 lessons". */
export const count = (value: number, one: string): string => `${formatNumber(value)} ${plural(value, one)}`;
