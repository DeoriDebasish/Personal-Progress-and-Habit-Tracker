let lock: WakeLockSentinel | null = null;
let isWanted = false;
let isAsking = false;

/**
 * Keeps the screen on. A phone would turn it off after a while, and then
 * nothing on the page goes on, not even the sound at the end. Browsers let go
 * of it when the page is out of sight, so ask again when it is back.
 */
export function keepAwake(isOn: boolean): void {
  isWanted = isOn;
  if (isOn) void ask();
  else void lock?.release();
}

async function ask(): Promise<void> {
  if (lock || isAsking || document.hidden || !navigator.wakeLock) return;
  isAsking = true;
  // A phone that is saving its battery says no.
  lock = await navigator.wakeLock.request('screen').catch(() => null);
  isAsking = false;
  lock?.addEventListener('release', () => (lock = null));
  if (!isWanted) void lock?.release();
}
