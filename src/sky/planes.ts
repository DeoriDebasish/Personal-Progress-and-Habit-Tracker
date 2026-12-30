import {
  BufferGeometry,
  CatmullRomCurve3,
  Euler,
  Matrix4,
  PerspectiveCamera,
  Points,
  PointsMaterial,
  Quaternion,
  Scene,
  Vector3,
  WebGLRenderer,
} from 'three';
import {isCalm} from '../isCalm';
import {Origami, SHEET_HEIGHT} from './origami';
import {Paper} from './paper';

/** One paper plane for each thing done today. */
export interface PlaneInfo {
  id: string;
  color: string;
}

/** What folds into a plane. */
type Foldable = Paper | Origami;

/** A piece of paper on the page, in pixels from the top left of the window. */
interface Sheet {
  x: number;
  y: number;
  width: number;
  height: number;
  /** In degrees, as CSS turns it. */
  angle?: number;
  color: string;
}

interface Circling {
  paper: Foldable;
  /** How far behind the leader it flies, as a share of the circle. */
  behind: number;
  /** 0 when it has just come in or is about to leave, 1 when it is there. */
  presence: number;
  isLeaving: boolean;
}

/** The large plane on the flight path. It goes where its guide on the page goes. */
interface Pilot {
  paper: Paper;
  guide: HTMLElement;
}

/** The sheet that folds itself step by step. */
export interface Folding {
  /** Where it lies, and how much room it has. */
  guide: HTMLElement;
  /** 0 is a flat sheet and 1 is a plane. */
  share: number;
  /** It only moves for the next step, and nothing is drawn in between. */
  isResting: boolean;
}

/** How it is right now, on its way to what it should be. */
interface Laid {
  paper: Origami;
  share: number;
  /** How fast it is folding, in shares per second. */
  speed: number;
  /** How much it sways, from 0 to 1. */
  sway: number;
  /** 1 when it is there. Below 0 it is still to come, and at 0 it is right beside the window. */
  presence: number;
}

interface Flight {
  paper: Foldable;
  time: number;
  path: CatmullRomCurve3;
  start: Quaternion;
  /** How far it was folded already, and how large it was. Only for the sheet that folded itself. */
  from?: {share: number; size: number};
  /** The plane it becomes. Without one it flies off the page. */
  id?: string;
}

const LENGTH = 54;
const PILOT_LENGTH = 92;
const LAP_SECONDS = 34;
const FOLD_SECONDS = 0.75;
const FLIGHT_SECONDS = 2.3;
/** For the sheet that folded itself. It is large, and takes the long way out. */
const LONG_FLIGHT_SECONDS = 4.4;
/** Its width in the scene. On the page it is as large as fits. */
const SHEET_WIDTH = 280;
/** White on one side and pink on the other. The shade fits the red sky behind it. */
const SHEET_COLORS = ['#ffffff', '#ffd0c2', '#b48fb8'] as const;
const MOST_PLANES = 24;

const clamp = (value: number) => Math.min(1, Math.max(0, value));
const smooth = (value: number) => clamp(value) ** 2 * (3 - 2 * clamp(value));

/** In degrees: tilted away from you, over to the side, and turned as CSS does it. */
const pose = (away: number, over: number, turned: number) =>
  new Quaternion().setFromEuler(new Euler(...([-away, over, -turned].map(angle => (angle * Math.PI) / 180) as [number, number, number]), 'ZXY'));
/** How the sheet lies while it is flat, and how it stands ready as a plane. */
const LYING = pose(46, 0, -16);
const READY = pose(44, -14, 32);

/** Points the nose along a direction, with the top of the wings half turned to you. */
function heading(direction: Vector3, bank = 0): Quaternion {
  const nose = direction.clone().normalize();
  const top = new Vector3(bank, 0.5, 0.87).normalize();
  const side = new Vector3().crossVectors(nose, top).normalize();
  const up = new Vector3().crossVectors(side, nose);
  return new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(side, nose, up));
}

/** Everything made of paper flies in one see-through picture over the whole window. */
export class PaperSky {
  private readonly canvas = document.createElement('canvas');
  private readonly renderer: WebGLRenderer;
  private readonly scene = new Scene();
  private readonly camera = new PerspectiveCamera(36, 1, 10, 20_000);
  private readonly circling = new Map<string, Circling>();
  private readonly flights: Flight[] = [];
  private readonly trail = new Points(
    new BufferGeometry(),
    new PointsMaterial({color: '#ffffff', size: 2.2, sizeAttenuation: false, transparent: true, opacity: 0.6}),
  );
  private readonly watcher = new ResizeObserver(() => this.resize());
  /** What the planes fly around. */
  private center: HTMLElement | null = null;
  private ring = new CatmullRomCurve3();
  private pilot: Pilot | null = null;
  private folding: Folding | null = null;
  private laid: Laid | null = null;
  private lap = 0;
  private frame = 0;
  private last = 0;

  constructor(parent: HTMLElement) {
    this.renderer = new WebGLRenderer({canvas: this.canvas, alpha: true, antialias: true, powerPreference: 'low-power'});
    this.canvas.className = 'paper-sky';
    parent.append(this.canvas);
    this.trail.frustumCulled = false;
    this.trail.visible = false;
    this.scene.add(this.trail);
    this.watcher.observe(document.documentElement);
    window.addEventListener('scroll', this.wake, {passive: true});
    document.addEventListener('visibilitychange', this.wake);
    this.resize();
  }

  dispose(): void {
    cancelAnimationFrame(this.frame);
    this.watcher.disconnect();
    window.removeEventListener('scroll', this.wake);
    document.removeEventListener('visibilitychange', this.wake);
    for (const {paper} of [...this.circling.values(), ...this.flights]) paper.dispose();
    this.pilot?.paper.dispose();
    this.laid?.paper.dispose();
    this.renderer.dispose();
    this.canvas.remove();
  }

  /** Sends one plane around the element for each thing done. */
  circle(center: HTMLElement | null, planes: PlaneInfo[]): void {
    const isNew = center !== this.center;
    if (this.center) this.watcher.unobserve(this.center);
    this.center = center;
    if (center) this.watcher.observe(center);

    const wanted = planes.slice(-MOST_PLANES);
    for (const [id, plane] of this.circling) plane.isLeaving = !wanted.some(item => item.id === id);
    for (const {id, color} of wanted) {
      if (this.circling.has(id)) continue;
      // The sheet that was just folded becomes this plane.
      const flight = this.flights.find(item => !item.id && item.paper.object.name === color);
      if (flight) flight.id = id;
      const paper = flight?.paper ?? this.addPaper(color);
      this.circling.set(id, {paper, behind: this.circling.size * this.gap(), presence: flight || isNew ? 1 : 0, isLeaving: false});
    }
    this.resize();
  }

  /**
   * Keeps one large plane where the guide is. The guide says how steep it flies
   * in data-angle, in degrees, and data-way is -1 while it flies back.
   */
  follow(guide: HTMLElement | null): void {
    if (this.pilot) this.remove(this.pilot.paper);
    this.pilot = guide && {guide, paper: new Paper('#ffffff', PILOT_LENGTH)};
    if (this.pilot) this.scene.add(this.pilot.paper.object);
    this.wake();
  }

  /** Keeps a sheet where the guide is, folded as far as it says. */
  fold(folding: Folding | null): void {
    if (this.laid && folding?.guide !== this.folding?.guide) {
      this.remove(this.laid.paper);
      this.laid = null;
    }
    this.folding = folding;
    if (folding) this.laid ??= this.layDown(folding.share, 0);
    this.wake();
  }

  /** The sheet gets its last fold and flies off, and a new one comes in. On a page without a sheet, such a plane flies past. */
  letGo(): void {
    if (isCalm()) return;
    if (this.laid && this.folding) {
      const {paper, share} = this.laid;
      const {left, top, width, height} = this.folding.guide.getBoundingClientRect();
      const path = this.wayOut(left + width / 2, top + height / 2);
      this.flights.push({paper, time: 0, path, start: paper.object.quaternion.clone(), from: {share, size: paper.object.scale.x}});
      this.laid = this.layDown(0, -3);
    } else {
      const {paper} = this.layDown(1, 1);
      const path = this.wayPast();
      this.flights.push({paper, time: 0, path, start: heading(path.getTangent(0)), from: {share: 1, size: 0.75}});
    }
    this.wake();
  }

  private layDown(share: number, presence: number): Laid {
    const paper = new Origami(SHEET_WIDTH, ...SHEET_COLORS);
    this.scene.add(paper.object);
    return {paper, share, speed: 0, sway: 1, presence};
  }

  /** Folds a sheet that is on the page into a plane, and lets it go. */
  launch(sheet: Sheet): void {
    if (isCalm()) return;
    const paper = this.addPaper(sheet.color, sheet);
    paper.fold(0);
    const start = new Quaternion().setFromAxisAngle(new Vector3(0, 0, 1), (-(sheet.angle ?? 0) * Math.PI) / 180);
    this.flights.push({paper, time: 0, start, path: this.route(sheet)});
    this.wake();
  }

  private addPaper(color: string, box?: {width: number; height: number}): Paper {
    const paper = new Paper(color, LENGTH, box);
    paper.object.name = color;
    this.scene.add(paper.object);
    return paper;
  }

  private remove(paper: Foldable): void {
    this.scene.remove(paper.object);
    paper.dispose();
  }

  private readonly gap = (): number => 1 / Math.max(11, this.circling.size + 1);

  /** From the page to the scene, where up is positive and the middle of the window is zero. */
  private place = (x: number, y: number, z = 0) => new Vector3(x - innerWidth / 2, innerHeight / 2 - y, z);

  private isRingInView(): boolean {
    if (!this.center?.isConnected) return false;
    const {top, bottom} = this.center.getBoundingClientRect();
    return bottom > -140 && top < innerHeight + 140;
  }

  /** The way out: a loop to the left and up to the others, or a small loop and off the page. */
  private route({x, y}: Sheet): CatmullRomCurve3 {
    const w = innerWidth;
    const h = innerHeight;
    if (this.isRingInView() && this.center) {
      const box = this.center.getBoundingClientRect();
      const middle = (box.left + box.right) / 2;
      const left = Math.max(w * 0.12, box.left - w * 0.34);
      return new CatmullRomCurve3([
        this.place(x, y),
        this.place(x + (left - x) * 0.18, y + 26, 190),
        this.place(x + (left - x) * 0.7, y - h * 0.02, 130),
        this.place(left, box.top + box.height * 0.18, 20),
        this.place(left + w * 0.1, box.top - h * 0.12, -90),
        this.place(middle - box.width * 0.5, box.top - h * 0.1, -160),
      ]);
    }
    // Away from the nearest edge first, so the loop stays in the window.
    const way = x > w * 0.6 ? -1 : 1;
    const step = (right: number, up: number, z: number) => this.place(x + right * way, y - up, z);
    return new CatmullRomCurve3([
      step(0, 0, 0),
      step(50, -14, 60),
      step(200, 50, 120),
      step(290, 190, 60),
      step(190, 270, 0),
      step(110, 170, 40),
      step(240, 110, 60),
      step(420, 260, 0),
      this.place(way > 0 ? w + 260 : -260, Math.min(-160, y - h * 0.9), -100),
    ]);
  }

  /** Up and over to the left, once around the page, and out at the upper right. */
  private wayOut(x: number, y: number): CatmullRomCurve3 {
    const w = innerWidth;
    const h = innerHeight;
    return new CatmullRomCurve3([
      this.place(x, y),
      this.place(x + w * 0.05, y - h * 0.16, 30),
      this.place(x - w * 0.06, y - h * 0.32, -60),
      this.place(x - w * 0.36, y - h * 0.3, -200),
      this.place(w * 0.14, y - h * 0.04, -120),
      this.place(w * 0.32, y + h * 0.2, 60),
      this.place(w * 0.68, y - h * 0.02, 80),
      this.place(w + 260, y - h * 0.62, -60),
    ]);
  }

  /** In at the lower left, a loop in the middle, and out at the upper right. */
  private wayPast(): CatmullRomCurve3 {
    const w = innerWidth;
    const h = innerHeight;
    return new CatmullRomCurve3([
      this.place(-240, h * 0.9),
      this.place(w * 0.3, h * 0.7, 60),
      this.place(w * 0.66, h * 0.44, 40),
      this.place(w * 0.54, h * 0.2, -60),
      this.place(w * 0.34, h * 0.36, -40),
      this.place(w * 0.6, h * 0.52, 60),
      this.place(w + 260, h * 0.16, -60),
    ]);
  }

  private resize(): void {
    const w = innerWidth;
    const h = innerHeight;
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    this.renderer.setSize(w, h);
    // From this far away, one unit at depth zero is exactly one pixel.
    this.camera.position.z = h / 2 / Math.tan((this.camera.fov * Math.PI) / 360);
    this.standAt(new Vector3());

    if (this.center) {
      const {offsetWidth, offsetHeight} = this.center;
      const x = offsetWidth / 2 + Math.min(96, w * 0.09);
      const y = offsetHeight / 2 + 64;
      // Low and close in front of the cards, high and far behind them.
      this.ring = new CatmullRomCurve3(
        [
          [0, -1.02, 190],
          [-0.86, -0.72, 130],
          [-1.08, 0, 0],
          [-0.8, 0.74, -150],
          [0, 1.05, -230],
          [0.8, 0.8, -170],
          [1.06, 0.05, 0],
          [0.82, -0.74, 130],
        ].map(([right, up, z]) => new Vector3(right * x, up * y, z)),
        true,
      );
      this.trail.geometry.setFromPoints(this.ring.getSpacedPoints(150));
      (this.trail.material as PointsMaterial).size = 2.2 * Math.min(devicePixelRatio, 2);
    }
    this.wake();
  }

  /** The camera stands right in front of this point, so what is around it looks the same from every side. */
  private standAt({x, y}: Vector3): void {
    const {position, projectionMatrix, projectionMatrixInverse, near, far} = this.camera;
    const share = near / position.z;
    const [right, top] = [innerWidth / 2, innerHeight / 2];
    position.set(x, y, position.z);
    projectionMatrix.makePerspective((-right - x) * share, (right - x) * share, (top - y) * share, (-top - y) * share, near, far);
    projectionMatrixInverse.copy(projectionMatrix).invert();
  }

  private readonly wake = (): void => {
    if (this.frame) return;
    this.last = performance.now();
    this.frame = requestAnimationFrame(this.draw);
  };

  private readonly draw = (now: number): void => {
    this.frame = 0;
    const seconds = Math.min(0.05, (now - this.last) / 1000);
    this.last = now;
    const hasRing = this.isRingInView() && this.circling.size > 0;
    const isStill = isCalm();

    if (hasRing) this.flyRing(isStill ? 0 : seconds, isStill);
    this.trail.visible = hasRing;
    for (const {paper} of this.circling.values()) paper.object.visible = hasRing;
    const hasPilot = this.flyPilot(now, isStill ? 1 : seconds, isStill);
    const sheet = this.foldSheet(now, seconds, isStill);
    this.flyOut(seconds);

    const isBusy = hasRing || hasPilot || sheet !== 'gone' || this.flights.length > 0;
    this.canvas.hidden = !isBusy;
    if (isBusy) this.renderer.render(this.scene, this.camera);
    // Nothing is drawn while there is nothing to see.
    if (!document.hidden && (this.flights.length > 0 || ((hasRing || hasPilot || sheet === 'moving') && !isStill))) {
      this.frame = requestAnimationFrame(this.draw);
    }
  };

  private flyRing(seconds: number, isStill: boolean): void {
    const box = this.center!.getBoundingClientRect();
    const middle = this.place((box.left + box.right) / 2, (box.top + box.bottom) / 2);
    this.trail.position.copy(middle);
    this.standAt(middle);
    this.lap = (this.lap + seconds / LAP_SECONDS) % 1;

    let index = 0;
    for (const [id, plane] of this.circling) {
      const target = index * this.gap();
      plane.behind += (target - plane.behind) * (isStill ? 1 : clamp(seconds * 1.5));
      plane.presence = isStill ? 1 : clamp(plane.presence + (plane.isLeaving ? -seconds * 2 : seconds * 1.4));
      if (plane.isLeaving && (plane.presence === 0 || isStill)) {
        this.remove(plane.paper);
        this.circling.delete(id);
        continue;
      }
      index += 1;
      if (this.flights.some(flight => flight.id === id)) continue;
      const {position, direction} = this.onRing(plane, middle);
      plane.paper.object.position.copy(position);
      plane.paper.object.quaternion.copy(heading(direction, 0.35));
      plane.paper.object.scale.setScalar(smooth(plane.presence));
    }
  }

  /** Says whether there is a pilot to see. */
  private flyPilot(now: number, seconds: number, isStill: boolean): boolean {
    if (!this.pilot) return false;
    const {guide, paper} = this.pilot;
    const {x, y} = guide.getBoundingClientRect();
    const isInView = guide.isConnected && y > -120 && y < innerHeight + 120;
    paper.object.visible = isInView;
    if (!isInView) return false;

    const angle = (Number(guide.dataset.angle ?? 0) * Math.PI) / 180;
    const way = Number(guide.dataset.way ?? 1);
    const nose = new Vector3(Math.cos(angle) * way, Math.sin(angle) * way, 0.12);
    const sway = isStill ? 0 : Math.sin(now / 1100);
    paper.object.position.copy(this.place(x, y + sway * 4, 60));
    paper.object.quaternion.slerp(heading(nose, 0.35 + sway * 0.12), clamp(seconds * 7));
    return true;
  }

  private foldSheet(now: number, seconds: number, isStill: boolean): 'gone' | 'resting' | 'moving' {
    if (!this.laid || !this.folding) return 'gone';
    const {laid} = this;
    const {guide, share, isResting} = this.folding;
    const box = guide.getBoundingClientRect();
    const isInView = guide.isConnected && box.bottom > -80 && box.top < innerHeight + 80;
    laid.paper.object.visible = isInView;
    if (!isInView) return 'gone';

    // Like a spring that never overshoots: it starts softly and ends softly.
    laid.speed += ((share - laid.share) * 14 - laid.speed * 7.5) * seconds;
    laid.share += laid.speed * seconds;
    if (isStill || (Math.abs(share - laid.share) < 0.0004 && Math.abs(laid.speed) < 0.002)) {
      laid.share = share;
      laid.speed = 0;
    }
    laid.sway += ((isResting ? 0 : 1) - laid.sway) * clamp(seconds * 2.5);
    if (isStill || (isResting && laid.sway < 0.004)) laid.sway = 0;
    laid.presence = isStill ? 1 : Math.min(1, laid.presence + seconds * 1.1);

    const {object} = laid.paper;
    // With some room to turn in.
    const size = Math.min(box.width / 1.23, box.height / SHEET_HEIGHT) / SHEET_WIDTH;
    const [slow, slower] = [Math.sin(now / 1300) * laid.sway, Math.sin(now / 1900) * laid.sway];
    const middle = this.place((box.left + box.right) / 2, (box.top + box.bottom) / 2);
    this.standAt(middle);
    // It comes in from the side like the cards do.
    const away = (1 - smooth(laid.presence)) ** 2;
    object.position.copy(middle).add(new Vector3(away * (innerWidth - box.left + 60), slow * 6 - away * 90, 0));
    object.quaternion
      .copy(LYING)
      .slerp(READY, smooth(laid.share))
      .premultiply(pose(slower * 3, slow * 3, away * 50 + slower * 1.4));
    object.scale.setScalar(size);
    laid.paper.fold(laid.share);
    return laid.share !== share || laid.sway > 0 || laid.presence < 1 ? 'moving' : 'resting';
  }

  private onRing({behind}: Circling, middle: Vector3) {
    // The first plane starts at the top right, where the sky is open.
    const at = (this.lap - behind + 2.62) % 1;
    const bob = Math.sin((this.lap * 9 - behind * 6) * Math.PI * 2) * 5;
    const position = this.ring.getPointAt(at).add(middle);
    position.y += bob;
    return {position, direction: this.ring.getTangentAt(at)};
  }

  private flyOut(seconds: number): void {
    for (const flight of [...this.flights]) {
      flight.time += seconds;
      const {paper, path, start, time, id, from} = flight;
      const folded = clamp(time / FOLD_SECONDS);
      paper.fold(from ? from.share + (1 - from.share) * folded : folded);
      // The large one gets smaller, as if it flew away from you.
      if (from) paper.object.scale.setScalar(from.size * (1 - 0.6 * smooth(time / 2.2)));
      const share = clamp((time - FOLD_SECONDS * 0.62) / (from ? LONG_FLIGHT_SECONDS : FLIGHT_SECONDS));
      // Slow off the hand, then steady.
      const along = share ** 1.35;
      const position = path.getPoint(along);
      const turn = heading(path.getTangent(Math.min(0.999, along + 0.001)), 0.35);

      const plane = id ? this.circling.get(id) : undefined;
      if (plane && this.center?.isConnected) {
        const box = this.center.getBoundingClientRect();
        const spot = this.onRing(plane, this.place((box.left + box.right) / 2, (box.top + box.bottom) / 2));
        const joined = smooth((share - 0.52) / 0.48);
        position.lerp(spot.position, joined);
        turn.slerp(heading(spot.direction, 0.35), joined);
      }
      paper.object.position.copy(position);
      paper.object.quaternion.copy(start).slerp(turn, smooth(time / (FOLD_SECONDS * 1.5)));
      paper.object.visible = true;
      if (share < 1) continue;
      this.flights.splice(this.flights.indexOf(flight), 1);
      if (!plane) this.remove(paper);
    }
  }
}
