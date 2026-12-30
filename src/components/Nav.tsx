import {IconButton} from '@astryxdesign/core/IconButton';
import {Icon} from '@astryxdesign/core/Icon';
import {Moon, Sun} from 'lucide-react';
import {type CSSProperties, useEffect, useState} from 'react';
import {isDeep} from '../areas';
import {useTimeLeft} from '../countdown/countdown';
import {toggleNight, useNight} from '../useNight';
import {linkTo, type PageName, pageLabels, pageNames} from '../usePage';
import {LogMenu} from './LogMenu';

/** Letters that roll over when you point at the link or button around them. */
export function Roll({text}: {text: string}) {
  return (
    <span className="roll" aria-hidden>
      {[...text].map((letter, index) => (
        <span key={index} data-letter={letter} style={{'--index': index} as CSSProperties}>
          {letter}
        </span>
      ))}
    </span>
  );
}

function useIsScrolled(distance: number): boolean {
  const [isScrolled, setIsScrolled] = useState(false);
  useEffect(() => {
    const update = () => setIsScrolled(window.scrollY > distance);
    update();
    window.addEventListener('scroll', update, {passive: true});
    return () => window.removeEventListener('scroll', update);
  }, [distance]);
  return isScrolled;
}

/** The menu floats over the sky. Once you scroll, it shrinks to where you are. */
export function Nav({page}: {page: PageName}) {
  const isScrolled = useIsScrolled(120);
  const isNight = useNight();
  const timeLeft = useTimeLeft();
  const [isOpen, setIsOpen] = useState(false);
  const place = `${String(pageNames.indexOf(page) + 1).padStart(2, '0')} / ${String(pageNames.length).padStart(2, '0')}`;

  useEffect(() => setIsOpen(false), [page, isScrolled]);

  return (
    <div
      className="nav"
      data-over-sky={(!isScrolled && isDeep(page)) || undefined}
      data-compact={isScrolled || undefined}
      data-open={isOpen || undefined}
      onKeyDown={event => event.key === 'Escape' && setIsOpen(false)}>
      <a className="nav-mark" href={linkTo('today')} aria-label="Progress Tracker, go to today">
        <svg viewBox="0 0 32 32" aria-hidden>
          <path d="M27 5 4 14.5l8.3 3.4z" />
          <path d="M27 5 12.3 17.9l.9 8.1 3.6-6.2z" />
          <path d="M27 5l-10.200 14.800 6.200 4.700z" />
        </svg>
      </a>
      <nav className="nav-pill" aria-label="Pages">
        <button className="nav-here mono" type="button" aria-expanded={isOpen} onClick={() => setIsOpen(!isOpen)}>
          <span className="nav-here-inner">
            <span className="nav-dot" />
            <span className="nav-place">{place} — </span>
            <span className="nav-name">{pageLabels[page]}</span>
          </span>
        </button>
        <div className="nav-links">
          <ul>
            {pageNames.map(name => {
              const aside = name === 'pomodoro' && name !== page && timeLeft;
              return (
                <li key={name}>
                  <a
                    href={linkTo(name)}
                    aria-label={aside ? `${pageLabels[name]}, ${aside}` : pageLabels[name]}
                    aria-current={name === page ? 'page' : undefined}>
                    <Roll text={pageLabels[name]} />
                    {aside && <span className="nav-aside">{aside}</span>}
                  </a>
                </li>
              );
            })}
          </ul>
        </div>
        <LogMenu />
        <span className="nav-progress" aria-hidden />
      </nav>
      <div className="nav-side">
        <IconButton
          label={isNight ? 'Switch to day' : 'Switch to night'}
          variant="cloud"
          icon={<Icon icon={isNight ? Moon : Sun} />}
          onClick={toggleNight}
        />
      </div>
    </div>
  );
}
