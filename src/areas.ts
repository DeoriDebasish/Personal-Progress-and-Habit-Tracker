import type {CSSProperties} from 'react';
import type {PageName} from './usePage';

interface Look {
  /** The color of its cards, graphs and paper planes. Dark ink reads well on all of them. */
  base: string;
  /** The sky over its page by day, from the top down. */
  sky: [top: string, bottom: string];
  /** The top of the same sky by night. */
  night: string;
  /** The shaded side of the clouds in that sky. */
  shade: string;
}

const blue: Look = {base: '#9fd3fa', sky: ['#2b78c4', '#28629b'], night: '#2c4c7e', shade: '#96b8e4'};

/**
 * Every page has its own sky, and each area its own color. A color belongs to
 * one area and to nothing else, so it always tells you what something is about.
 */
const looks: Record<PageName, Look> = {
  today: blue,
  progress: blue,
  habits: {base: '#2fd08f', sky: ['#2fd08f', '#8de8c6'], night: '#1c4d71', shade: '#a2dcc6'},
  study: {base: '#b2a6ff', sky: ['#b2a6ff', '#dcd6ff'], night: '#32457f', shade: '#bbb2ef'},
  fitness: {base: '#ff8a1f', sky: ['#ff8a1f', '#ffc07a'], night: '#3f4667', shade: '#ffc797'},
  projects: {base: '#f7cb46', sky: ['#f7cb46', '#ffe596'], night: '#3a4d6c', shade: '#ecd38f'},
  books: {base: '#f196e4', sky: ['#f196e4', '#fccdf4'], night: '#3d447b', shade: '#e4b0e4'},
  pomodoro: {base: '#ff7a6b', sky: ['#ff7a6b', '#ffb9a6'], night: '#4a3f66', shade: '#f0b3a9'},
};

export const colorOf = (name: PageName): string => looks[name].base;
export const shadeOf = (name: PageName): string => looks[name].shade;
export const skyTopOf = (name: PageName, isNight: boolean): string => (isNight ? looks[name].night : looks[name].sky[0]);

/** The blue sky is just deep enough for small white text. The bright ones carry ink. */
export const isDeep = (name: PageName): boolean => looks[name] === blue;

/** Gives an element, and everything in it, the colors of one page. */
export function areaStyle(name: PageName): CSSProperties {
  const {base, sky, night} = looks[name];
  return {'--area': base, '--sky-top': sky[0], '--sky-bottom': sky[1], '--sky-night': night} as CSSProperties;
}
