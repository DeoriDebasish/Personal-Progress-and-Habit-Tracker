import {useRef, useState} from 'react';
import {count} from '../data/days';
import {useReach} from './Giant';

const twoDigits = (value: number): string[] => [...String(value).padStart(2, '0')];

/** The time that is left, as large as it gets. The minutes are bold and the seconds light. */
export function Clock({seconds}: {seconds: number}) {
  const ref = useRef<HTMLHeadingElement>(null);
  useReach(ref);
  return (
    <h1 ref={ref} className="giant clock" aria-label={`Pomodoro, ${count(Math.ceil(seconds / 60), 'minute')} left`}>
      <span className="clock-minutes" aria-hidden>
        {twoDigits(Math.floor(seconds / 60)).map((digit, place) => (
          <Turning key={place} digit={digit} />
        ))}
      </span>
      <span className="clock-seconds" aria-hidden>
        <span className="letter">:</span>
        {twoDigits(seconds % 60).map((digit, place) => (
          <Turning key={place} digit={digit} />
        ))}
      </span>
    </h1>
  );
}

/** The next digit comes in from above and pushes the last one out. */
function Turning({digit}: {digit: string}) {
  const [shown, setShown] = useState<{digit: string; last?: string}>({digit});
  if (shown.digit !== digit) setShown({digit, last: shown.digit});
  return (
    <span className="letter clock-digit" data-digit={digit}>
      <span key={shown.digit} data-last={shown.last}>
        {shown.digit}
      </span>
    </span>
  );
}
