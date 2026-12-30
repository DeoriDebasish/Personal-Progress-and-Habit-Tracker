import {type RefObject, useEffect, useLayoutEffect, useRef} from 'react';
import {colorOf} from '../areas';
import {type Block} from '../data/blocks';
import type {PageName} from '../usePage';
import type {Folding, PaperSky, PlaneInfo} from './planes';

let sky: PaperSky | undefined;
/** What should be circling, for when the picture opens later than the page. */
let circle: {center: HTMLElement | null; planes: PlaneInfo[]} = {center: null, planes: []};
let guide: HTMLElement | null = null;
let folding: Folding | null = null;

/** Holds the picture all paper flies in. It is over the page, and clicks go through it. */
export function PaperPlanes() {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let isGone = false;
    // The 3D takes a while to load on a phone, and the page doesn't wait for it.
    import('./planes')
      .then(({PaperSky}) => {
        if (isGone) return;
        sky = new PaperSky(ref.current!);
        sky.circle(circle.center, circle.planes);
        sky.follow(guide);
        sky.fold(folding);
      })
      // Without 3D graphics the page works the same, only without planes.
      .catch(() => {});
    return () => {
      isGone = true;
      sky?.dispose();
      sky = undefined;
    };
  }, []);
  return <div ref={ref} aria-hidden />;
}

/** One plane around the element for each thing done today. */
export function useCirclingPlanes(center: RefObject<HTMLElement | null>, done: Block[]): void {
  const key = done.map(({id}) => id).join();
  useLayoutEffect(() => {
    circle = {center: center.current, planes: done.map(({id, area}) => ({id, color: colorOf(area)}))};
    sky?.circle(circle.center, circle.planes);
    // The key says when the list has really changed.
  }, [key]);
  useEffect(
    () => () => {
      circle = {center: null, planes: []};
      sky?.circle(null, []);
    },
    [],
  );
}

/** A large plane that goes wherever this element goes. */
export function usePilot(ref: RefObject<HTMLElement | null>): void {
  useEffect(() => {
    guide = ref.current;
    sky?.follow(guide);
    return () => {
      guide = null;
      sky?.follow(null);
    };
  }, [ref]);
}

/** Lays a sheet where this element is, and folds it as far as this: 0 is flat and 1 is a plane. */
export function useFolding(ref: RefObject<HTMLElement | null>, share: number, isResting: boolean): void {
  useEffect(() => {
    folding = ref.current && {guide: ref.current, share, isResting};
    sky?.fold(folding);
  }, [ref, share, isResting]);
  useEffect(
    () => () => {
      folding = null;
      sky?.fold(null);
    },
    [],
  );
}

/** The sheet that was folding is a plane now and flies off. On another page, one flies past. */
export const letGo = (): void => sky?.letGo();

/** Folds something on the page into a paper plane that flies off. */
export function sendOff(element: Element | null | undefined, area: PageName, size?: {width: number; height: number; angle: number}): void {
  if (!element) return;
  const box = element.getBoundingClientRect();
  if (!box.width) return;
  sky?.launch({
    x: box.x + box.width / 2,
    y: box.y + box.height / 2,
    width: size?.width ?? box.width,
    height: size?.height ?? box.height,
    angle: size?.angle,
    color: colorOf(area),
  });
}
