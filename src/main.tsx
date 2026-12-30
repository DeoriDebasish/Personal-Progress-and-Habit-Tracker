import '@astryxdesign/core/reset.css';
import '@astryxdesign/core/astryx.css';
import '@fontsource-variable/bricolage-grotesque/opsz.css';
import '@fontsource-variable/caveat/index.css';
import '@fontsource-variable/jetbrains-mono/index.css';
import '@fontsource-variable/space-grotesk/index.css';
import './themes/tracker/tracker.css';
import './look.css';
import {StrictMode} from 'react';
import {createRoot} from 'react-dom/client';
import {App} from './App';
import {followCountdown} from './countdown/countdown';
import {store} from './data/store';
import {isDemo} from './isDemo';
import {isOnline} from './isOnline';

void store.open();
followCountdown();

// Another tab or device may have saved in the meantime. Phones only tell that the page is visible again.
window.addEventListener('focus', store.refresh);
window.addEventListener('online', store.refresh);
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') void store.refresh();
});

if (isOnline) {
  // Keeps the pages on the device, so the tracker also opens without internet.
  void navigator.serviceWorker?.register('/sw.js').catch(() => {});
} else if (!isDemo) {
  // Asks before closing while something is not in the file yet. Online, the device holds on to it.
  window.addEventListener('beforeunload', event => {
    if (store.getSnapshot().isSaving) event.preventDefault();
  });
}

// The graphs measure their labels only once, so the fonts have to be there first. A slow phone doesn't wait for long.
const fonts = [
  '800 1em "Bricolage Grotesque Variable"',
  '400 1em "Space Grotesk Variable"',
  '500 1em "JetBrains Mono Variable"',
  '600 1em "Caveat Variable"',
];
const enough = new Promise(resolve => setTimeout(resolve, 2500));
// With a letter, because the files for every other alphabet claim to be needed for a space.
await Promise.race([enough, Promise.all(fonts.map(font => document.fonts.load(font, 'a')))]).catch(() => {});

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
