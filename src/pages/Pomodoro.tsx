import {Button} from '@astryxdesign/core/Button';
import {Icon} from '@astryxdesign/core/Icon';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {Pause, Play, Square} from 'lucide-react';
import {useRef} from 'react';
import {Clock} from '../components/Clock';
import {DayLine} from '../components/DayLine';
import {Giant} from '../components/Giant';
import {Note} from '../components/Note';
import {allowChime} from '../countdown/chime';
import {countdown, type Session, sessions, useCountdown} from '../countdown/countdown';
import {formatTime} from '../data/days';
import {useFolding} from '../sky/PaperPlanes';
import {Hero} from '../sky/Sky';

/** A countdown for a time without interruptions. None of it goes into your progress. */
export function Pomodoro() {
  const {session, status, left, endsAt} = useCountdown();
  const sheet = useRef<HTMLDivElement>(null);
  const main = useRef<HTMLButtonElement>(null);

  const isRunning = status === 'running';
  const isStarted = isRunning || status === 'paused';
  const minutes = sessions[session];
  // In full minutes. Only the digits move in between, so the page stays calm while you work.
  const passed = Math.floor(minutes - left / 60);
  // The first fold comes with the start.
  useFolding(sheet, isStarted ? (passed + 1) / (minutes + 1) : 0, isRunning);

  function start(): void {
    allowChime();
    countdown.start();
  }
  function stop(): void {
    countdown.stop();
    // This button goes away, and the keyboard would start from the top again.
    main.current?.focus();
  }

  return (
    <Hero page="pomodoro" className={`hero-pomodoro ${isRunning ? 'hero-resting' : ''}`}>
      <div className="hero-text">
        <p className="mono hero-label" role="status">
          <span className="hero-dot" />
          {
            {
              ready: 'Pomodoro',
              running: `Pomodoro — until ${formatTime(endsAt)}`,
              paused: 'Pomodoro — paused',
              done: `Pomodoro — done at ${formatTime(endsAt)}`,
            }[status]
          }
        </p>
        {status === 'done' ? <Giant lines={['Time for', 'a break.']} /> : <Clock seconds={left} />}
        <DayLine done={passed} left={minutes - passed} />
        <div className="hero-actions">
          <Button
            ref={main}
            size="lg"
            variant="cloud"
            label={isRunning ? 'Pause' : status === 'paused' ? 'Continue' : 'Start'}
            icon={<Icon icon={isRunning ? Pause : Play} />}
            onClick={isRunning ? countdown.pause : start}
          />
          {isStarted ? (
            <Button size="lg" variant="glass" label="Stop" icon={<Icon icon={Square} />} onClick={stop} />
          ) : (
            <SegmentedControl label="How long" size="lg" value={session} onChange={value => countdown.choose(value as Session)}>
              <SegmentedControlItem value="short" label="Short" />
              <SegmentedControlItem value="long" label="Long" />
            </SegmentedControl>
          )}
        </div>
      </div>
      <div className="hero-side">
        <div ref={sheet} className="folding" />
        {!isStarted && <Note>folds while you work, then flies off</Note>}
      </div>
    </Hero>
  );
}
