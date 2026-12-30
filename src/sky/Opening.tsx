import {useEffect, useState} from 'react';
import {isCalm} from '../isCalm';

const KEY = 'progress-tracker-opened';
/** How long the plane writes before the page opens. */
const WRITING = 1500;
const LEAVING = 900;

/**
 * Once per visit: a paper plane draws a loop on an empty page, and the page
 * opens along its path. On a phone you are there to log something quickly, so
 * there it only shows while the phone has nothing else to show yet.
 */
export function Opening({isReady}: {isReady: boolean}) {
  const [step, setStep] = useState<'writing' | 'leaving' | 'gone'>(() => {
    const isQuickVisit = isReady && window.matchMedia('(pointer: coarse)').matches;
    return isCalm() || isQuickVisit || sessionStorage.getItem(KEY) ? 'gone' : 'writing';
  });

  useEffect(() => {
    if (step === 'gone' || !isReady) return;
    const timer =
      step === 'writing'
        ? setTimeout(() => setStep('leaving'), Math.max(0, WRITING - performance.now() + openedAt))
        : setTimeout(() => {
            sessionStorage.setItem(KEY, 'yes');
            setStep('gone');
          }, LEAVING);
    const skip = () => setStep('gone');
    window.addEventListener('keydown', skip, {once: true});
    return () => {
      clearTimeout(timer);
      window.removeEventListener('keydown', skip);
    };
  }, [step, isReady]);

  if (step === 'gone') return null;
  return (
    <div className="opening" data-leaving={step === 'leaving' || undefined} onPointerDown={() => setStep('gone')} aria-hidden>
      <svg viewBox="0 0 900 420">
        <defs>
          <mask id="opening-ink">
            <path className="opening-reveal" pathLength="1" d={LOOP} />
          </mask>
        </defs>
        <path className="opening-trail" mask="url(#opening-ink)" d={LOOP} />
        <g className="opening-plane" style={{offsetPath: `path("${LOOP}")`}}>
          <path d="M26 0-22-19-10 0z" />
          <path d="M26 0-10 0-22 19z" />
          <path d="M26 0-10 0-19 7z" />
        </g>
      </svg>
    </div>
  );
}

const LOOP = 'M20 330C180 360 330 330 430 250S560 60 460 50 340 190 460 250 720 230 880 60';
const openedAt = performance.now();
