import {AppShell} from '@astryxdesign/core/AppShell';
import {Banner} from '@astryxdesign/core/Banner';
import {Button} from '@astryxdesign/core/Button';
import {Theme} from '@astryxdesign/core/theme';
import {type ComponentType, useEffect, useLayoutEffect} from 'react';
import {areaStyle, skyTopOf} from './areas';
import {Giant} from './components/Giant';
import {Nav} from './components/Nav';
import {useTimeLeft} from './countdown/countdown';
import {store, useProgress} from './data/store';
import {DemoFoot} from './demo/DemoFoot';
import {isDemo} from './isDemo';
import {isOnline} from './isOnline';
import {Door} from './online/Door';
import {Foot} from './online/Foot';
import {Books} from './pages/Books';
import {Fitness} from './pages/Fitness';
import {Habits} from './pages/Habits';
import {Pomodoro} from './pages/Pomodoro';
import {Progress} from './pages/Progress';
import {Projects} from './pages/Projects';
import {Study} from './pages/Study';
import {Today} from './pages/Today';
import {Opening} from './sky/Opening';
import {PaperPlanes} from './sky/PaperPlanes';
import {CloudColors, Hero} from './sky/Sky';
import {trackerTheme} from './themes/tracker/tracker.js';
import {useNight} from './useNight';
import {type PageName, pageLabels, usePage} from './usePage';

const pages: Record<PageName, ComponentType> = {
  today: Today,
  progress: Progress,
  habits: Habits,
  study: Study,
  fitness: Fitness,
  projects: Projects,
  books: Books,
  pomodoro: Pomodoro,
};

export function App() {
  const {status, problem, isCutOff} = useProgress();
  const page = usePage();
  const isNight = useNight();
  const timeLeft = useTimeLeft();
  const Page = pages[page];

  // So the tab says how long it still takes, while you are somewhere else.
  const title = timeLeft ? `${timeLeft} | ${pageLabels.pomodoro}` : `${pageLabels[page]} | Progress Tracker`;
  useEffect(() => {
    document.title = title;
  }, [title]);

  // Menus and dialogs open outside the page, so its colors go on the document itself.
  useLayoutEffect(() => {
    for (const [name, value] of Object.entries(areaStyle(page))) {
      document.documentElement.style.setProperty(name, String(value));
    }
  }, [page]);

  // Phones color the bar at the top of the screen like this, so the sky goes on up there.
  const skyTop = skyTopOf(status === 'broken' || status === 'locked' ? 'today' : page, isNight);
  useLayoutEffect(() => {
    document.querySelector('meta[name="theme-color"]')!.setAttribute('content', skyTop);
  }, [skyTop]);

  return (
    <Theme theme={trackerTheme} mode={isNight ? 'dark' : 'light'}>
      <CloudColors page={page} />
      {status === 'broken' ? (
        <CannotOpen problem={problem} />
      ) : status === 'locked' ? (
        <Door />
      ) : (
        <AppShell variant="sky" height="auto" mobileNav={false}>
          <Nav page={page} />
          {status === 'ready' && <Page key={page} />}
          {status === 'ready' && isOnline && <Foot />}
          {status === 'ready' && isDemo && <DemoFoot />}
          {isCutOff && (
            <div className="cut-off">
              <Banner
                status="warning"
                container="section"
                title={isOnline ? 'No connection right now' : 'Your last changes are not saved yet'}
                description={
                  isOnline
                    ? 'You can keep logging. It is sent later.'
                    : 'The tracker has stopped. Open Start Progress Tracker again and leave this page open. Your changes will then save by themselves.'
                }
              />
            </div>
          )}
        </AppShell>
      )}
      <PaperPlanes />
      <Opening isReady={status !== 'opening'} />
    </Theme>
  );
}

/** Nothing is shown or saved until the data can be read, so it can never be replaced by an empty tracker. */
function CannotOpen({problem}: {problem: string}) {
  const [title, help] = isOnline
    ? [['No signal', 'up here.'], 'Check your internet, then try again.']
    : problem
      ? [
          ['Your file', 'is damaged,', 'not lost.'],
          'Nothing has been changed. To go back to an earlier day, open the data folder, copy the newest file out of backups, and rename the copy to progress.json.',
        ]
      : [['Engine', 'is off for', 'now.'], 'Open Start Progress Tracker, then try again.'];
  return (
    <main>
      <Hero page="today" className="hero-today">
        <div className="hero-text">
          <Giant lines={title} />
          <p className="hero-help">{help}</p>
          <div className="hero-actions">
            <Button size="lg" variant="cloud" label="Try again" onClick={store.open} />
          </div>
        </div>
      </Hero>
    </main>
  );
}
