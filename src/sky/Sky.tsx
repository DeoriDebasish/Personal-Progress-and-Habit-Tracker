import type {CSSProperties, ReactNode} from 'react';
import {areaStyle, colorOf, isDeep, shadeOf} from '../areas';
import type {PageName} from '../usePage';

interface Cloud {
  photo: 'bank' | 'drift' | 'lone' | 'mass' | 'puff' | 'tower';
  style: CSSProperties;
  /** How far it lags behind the page as you scroll, in pixels. Far clouds lag more. */
  lag: number;
  /** Seconds for one slow drift across. */
  pace: number;
  look?: 'far' | 'soft';
  isFlipped?: boolean;
}

/** Behind everything on the page. */
const far: Record<'today' | 'page', Cloud[]> = {
  today: [
    {photo: 'lone', style: {left: '74%', top: '12%', width: 'max(15rem, 33vw)'}, lag: 220, pace: 70, look: 'far'},
    {photo: 'drift', style: {left: '-17%', top: '33%', width: 'max(13rem, 29vw)'}, lag: 170, pace: 54, look: 'far', isFlipped: true},
    {photo: 'puff', style: {left: '40%', top: '9%', width: 'max(6rem, 13vw)'}, lag: 60, pace: 38, look: 'soft'},
    {photo: 'mass', style: {left: '22%', bottom: '-9vw', width: 'max(30rem, 56vw)'}, lag: 130, pace: 80, look: 'far'},
  ],
  page: [
    {photo: 'drift', style: {left: '58%', top: '15%', width: 'max(14rem, 30vw)'}, lag: 190, pace: 66, look: 'far'},
    {photo: 'lone', style: {left: '-12%', top: '34%', width: 'max(12rem, 26vw)'}, lag: 150, pace: 58, look: 'far', isFlipped: true},
    {photo: 'puff', style: {left: '43%', top: '12%', width: 'max(5rem, 10vw)'}, lag: 50, pace: 36, look: 'soft'},
  ],
};

/**
 * In front of the cards and the paper planes, where the sky melts into the page.
 * One end of the bank fades out in its photo. That end stays outside the window.
 */
const near: Record<'today' | 'page' | 'pomodoro', Cloud[]> = {
  today: [
    {photo: 'tower', style: {left: '-12%', bottom: '-7vw', width: 'max(20rem, 38vw)'}, lag: -50, pace: 62},
    {photo: 'bank', style: {left: '-4%', bottom: 'min(-12vw, -4rem)', width: 'max(50rem, 122vw)'}, lag: -90, pace: 90},
  ],
  page: [
    {photo: 'tower', style: {left: '64%', bottom: '-9vw', width: 'max(18rem, 34vw)'}, lag: -40, pace: 62, isFlipped: true},
    {photo: 'bank', style: {left: 'min(-14vw, -5.5rem)', bottom: 'min(-16.5vw, -5.5rem)', width: 'max(50rem, 122vw)'}, lag: -80, pace: 90, isFlipped: true},
  ],
  // Low on the left, so that nothing covers the buttons in a low window.
  pomodoro: [
    {photo: 'tower', style: {left: '-10%', bottom: '-10vw', width: 'max(18rem, 32vw)'}, lag: -40, pace: 62},
    {photo: 'bank', style: {left: '-4%', bottom: 'min(-15vw, -5rem)', width: 'max(50rem, 122vw)'}, lag: -80, pace: 90},
  ],
};

function Clouds({clouds}: {clouds: Cloud[]}) {
  return clouds.map(({photo, style, lag, pace, look, isFlipped}) => (
    <div key={photo} className="cloud" data-look={look} style={{...style, '--lag': `${lag}px`} as CSSProperties}>
      <div className="cloud-drift" style={{animationDuration: `${pace}s`}}>
        <img src={`${import.meta.env.BASE_URL}sky/${photo}.webp`} alt="" draggable={false} style={isFlipped ? {scale: '-1 1'} : undefined} />
      </div>
    </div>
  ));
}

interface HeroProps {
  page: PageName;
  className?: string;
  children: ReactNode;
}

/** The sky at the top of a page, with whatever stands in it. */
export function Hero({page, className = '', children}: HeroProps) {
  return (
    <header className={`hero ${className}`} data-deep={isDeep(page) || undefined} style={areaStyle(page)}>
      <div className="sky" aria-hidden>
        <div className="sky-glow" />
        <div className="sky-stars" />
        <Clouds clouds={page === 'today' ? far.today : far.page} />
      </div>
      <div className="hero-body">{children}</div>
      <div className="sky sky-front" aria-hidden>
        <Clouds clouds={page === 'today' || page === 'pomodoro' ? near[page] : near.page} />
        <div className="sky-melt" />
      </div>
    </header>
  );
}

const channels = (hex: string): number[] => [1, 3, 5].map(at => Number.parseInt(hex.slice(at, at + 2), 16) / 255);
const mix = (from: string, to: string, share: number): number[] =>
  channels(from).map((value, index) => value + (channels(to)[index] - value) * share);

/** What the clouds in the photos run between, from their shade to white. */
const SHADE = channels('#96b8e4');

/** Recolors them, so that their shade and their light fit another sky. */
function recolor(shade: number[], light: number[]): string {
  const slope = (channel: number) => (light[channel] - shade[channel]) / (1 - SHADE[0]);
  const row = (channel: number) => `${slope(channel)} 0 0 0 ${shade[channel] - slope(channel) * SHADE[0]}`;
  return `${row(0)} ${row(1)} ${row(2)} 0 0 0 1 0`;
}

/** The color filters the clouds use, one for the day and one for the night. */
export function CloudColors({page}: {page: PageName}) {
  return (
    <svg width="0" height="0" style={{position: 'absolute'}} aria-hidden>
      <filter id="clouds-by-day" colorInterpolationFilters="sRGB">
        <feColorMatrix values={recolor(channels(shadeOf(page)), [1, 1, 1])} />
      </filter>
      <filter id="clouds-by-night" colorInterpolationFilters="sRGB">
        <feColorMatrix values={recolor(mix('#2c4580', colorOf(page), 0.1), mix('#8ba5de', colorOf(page), 0.24))} />
      </filter>
    </svg>
  );
}
