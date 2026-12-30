let audio: AudioContext | undefined;

/** In hertz, and when each one starts, in seconds. A rising chord, as a plane takes off. */
const notes = [
  [587.33, 0],
  [739.99, 0.16],
  [880, 0.32],
  [1174.66, 0.56],
];
/** It comes twice, so you also hear it when you were deep in something. */
const TIMES = [0, 2.6];
const FADE = 2.4;

/** Browsers only allow sound after a press on the page, so this has to be called from one. */
export function allowChime(): void {
  if (audio) return;
  audio = new AudioContext();
  // It rests until it is needed, so the speaker does not stay on.
  void audio.resume().then(() => audio!.suspend());
}

/** A soft bell, and a short buzz on phones that can. */
export function chime(): void {
  // Before the first press, browsers don't allow this either.
  if (navigator.userActivation?.hasBeenActive) navigator.vibrate?.([180, 120, 180]);
  if (!audio) return;
  const context = audio;
  void context.resume().then(() => {
    ringOn(context);
    setTimeout(() => void context.suspend(), (TIMES[1] + FADE + 1) * 1000);
  });
}

export function ringOn(context: BaseAudioContext): void {
  const start = context.currentTime + 0.05;
  for (const time of TIMES) {
    for (const [tone, at] of notes) {
      // The second, quieter tone is what makes it sound like a bell.
      strike(context, tone, start + time + at, 0.26, FADE);
      strike(context, tone * 2.76, start + time + at, 0.055, FADE / 3);
    }
  }
}

function strike(context: BaseAudioContext, tone: number, at: number, volume: number, fade: number): void {
  const source = context.createOscillator();
  const level = context.createGain();
  source.frequency.value = tone;
  level.gain.setValueAtTime(0, at);
  level.gain.linearRampToValueAtTime(volume, at + 0.012);
  level.gain.exponentialRampToValueAtTime(0.0001, at + fade);
  source.connect(level).connect(context.destination);
  source.start(at);
  source.stop(at + fade);
}
