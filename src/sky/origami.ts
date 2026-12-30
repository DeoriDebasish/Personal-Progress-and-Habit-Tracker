import {
  BufferAttribute,
  BufferGeometry,
  Group,
  LineDashedMaterial,
  LineSegments,
  Mesh,
  type ShaderMaterial,
  Vector2,
  Vector3,
} from 'three';
import {paint, surface} from './paper';

/**
 * A sheet that becomes a plane the way you fold one by hand: one corner, then
 * the other, both edges once more, and the wings last. It looks right at every
 * moment, so it can also stop halfway.
 *
 * Every crease runs from the nose, at the middle of the upper edge. So a crease
 * is told by its angle with the line down the middle, and the sheet is cut
 * into triangles that all start at the nose.
 */
const CORNER = 45;
const EDGE = 22.5;
const WING = 6;
/** The height of the sheet, for a width of 1. */
export const SHEET_HEIGHT = 1.3;

const radians = (degrees: number) => (degrees * Math.PI) / 180;
const clamp = (value: number) => Math.min(1, Math.max(0, value));

/** Where the lower corner of the sheet is, seen from the nose. */
const FOOT = (Math.atan(0.5 / SHEET_HEIGHT) * 180) / Math.PI;
/** The cuts through the right half, before anything is folded. A crease also cuts what lies on top of it. */
const cuts = [0, WING, FOOT, EDGE, CORNER - WING, CORNER, CORNER + WING, 90 - EDGE, 90 - WING, 90];

const pieces = cuts.slice(1).map((to, index) => {
  const from = cuts[index];
  const middle = (from + to) / 2;
  const isCorner = middle > CORNER;
  const once = isCorner ? 90 - middle : middle;
  const isEdge = once > EDGE;
  const twice = isEdge ? 2 * EDGE - once : once;
  return {from, to, isCorner, isEdge, isWing: twice > WING};
});

/** The way from the nose along a crease of the right half. */
const crease = (angle: number) => new Vector3(Math.sin(radians(angle)), -Math.cos(radians(angle)), 0);
const [middle, wing, edge, corner] = [0, WING, EDGE, CORNER].map(crease);
/** From the nose to the rim of the sheet. */
const reach = (angle: number) => (angle < FOOT ? SHEET_HEIGHT / Math.cos(radians(angle)) : 0.5 / Math.sin(radians(angle)));
const rim = (angle: number) => crease(angle).multiplyScalar(reach(angle));

/** How far a shadow falls from what throws it, for each step above the sheet. */
const FALL = new Vector2(0.4, -0.75);

export class Origami {
  readonly object = new Group();
  private readonly sheet = new BufferGeometry();
  /** Where it will be folded, in the order of the folds. */
  private readonly marks = new BufferGeometry();
  private readonly positions = new BufferAttribute(new Float32Array(pieces.length * 2 * 3 * 3), 3);
  /** 1 for what lies still, and gets the shadow of what is being folded. */
  private readonly still = new BufferAttribute(new Float32Array(pieces.length * 2 * 3), 1);
  private readonly paper: ShaderMaterial;
  private readonly ink = new LineDashedMaterial({
    color: paint('#0b1220'),
    transparent: true,
    opacity: 0.32,
    dashSize: 0.022,
    gapSize: 0.022,
  });
  private folded = -1;

  constructor(
    private readonly width: number,
    front: string,
    back: string,
    shade: string,
  ) {
    this.paper = surface(front, back, shade, true);
    const faces: number[] = [];
    const distances: number[] = [];
    pieces.forEach(({from, to}, index) => {
      for (const isLeft of [false, true]) {
        const nose = (index + (isLeft ? pieces.length : 0)) * 3;
        // The same side faces you on both halves.
        faces.push(nose, ...(isLeft ? [nose + 2, nose + 1] : [nose + 1, nose + 2]));
        distances[nose] = 0;
        distances[nose + 1] = reach(from);
        distances[nose + 2] = reach(to);
      }
    });
    const mark = (from: number, isLeft = false) => {
      const nose = (pieces.findIndex(piece => piece.from === from) + (isLeft ? pieces.length : 0)) * 3;
      return [nose, nose + 1];
    };
    this.sheet.setAttribute('position', this.positions).setAttribute('still', this.still).setIndex(faces);
    this.marks
      .setAttribute('position', this.positions)
      .setAttribute('lineDistance', new BufferAttribute(new Float32Array(distances), 1))
      .setIndex([...mark(CORNER), ...mark(CORNER, true), ...mark(EDGE), ...mark(EDGE, true), ...mark(0)]);
    this.object.add(new Mesh(this.sheet, this.paper), new LineSegments(this.marks, this.ink));
    for (const part of this.object.children) part.frustumCulled = false;
    this.fold(0);
  }

  /** 0 is a flat sheet and 1 is a plane. */
  fold(share: number): void {
    if (share === this.folded) return;
    this.folded = share;
    const step = (index: number) => clamp(share * 5 - index);
    const wings = radians(84 * step(4));
    const halves = [
      [step(0), step(2)],
      [step(1), step(3)],
    ];
    // So thick that no layer shows through the next. It lies down on the others in the second half of its way.
    const layer = 1.2 / this.width;
    const lift = (turned: number) => layer * clamp(turned * 2 - 1);

    pieces.forEach(({from, to, isCorner, isEdge, isWing}, index) => {
      halves.forEach(([first, second], half) => {
        const isMoving = (isCorner && first > 0 && first < 1) || (isEdge && second > 0 && second < 1);
        [new Vector3(), rim(from), rim(to)].forEach((point, at) => {
          if (isCorner) point.applyAxisAngle(corner, Math.PI * first).z += lift(first);
          if (isEdge) point.applyAxisAngle(edge, Math.PI * second).z += lift(second) * 3;
          if (isWing) point.applyAxisAngle(wing, -wings);
          point.applyAxisAngle(middle, wings);
          const place = (index + half * pieces.length) * 3 + at;
          this.positions.setXYZ(place, (half ? -point.x : point.x) * this.width, (point.y + SHEET_HEIGHT / 2) * this.width, point.z * this.width);
          this.still.setX(place, isMoving ? 0 : 1);
        });
      });
    });
    this.positions.needsUpdate = this.still.needsUpdate = true;
    // Two points for each mark. A fold that has begun needs none.
    this.marks.setDrawRange(Math.ceil(share * 5) * 2, Infinity);
    this.throwShadow(share * 5);
  }

  /** What is being folded is a triangle too: the nose, the end of its crease, and a tip that comes over. */
  private throwShadow(at: number): void {
    const step = Math.min(4, Math.floor(at));
    const turned = Math.PI * (at - step);
    const [axis, angle, tip] = step < 2 ? [corner, CORNER, rim(90)] : [edge, EDGE, rim(CORNER)];
    tip.applyAxisAngle(axis, turned);
    const flip = step % 2 ? -1 : 1;
    const corners = [new Vector2(), new Vector2(rim(angle).x * flip, rim(angle).y), new Vector2(tip.x * flip, tip.y).addScaledVector(FALL, tip.z)];
    for (const point of corners) {
      point.y += SHEET_HEIGHT / 2;
      point.multiplyScalar(this.width);
    }
    const {uniforms} = this.paper;
    uniforms.shadow.value = corners;
    uniforms.blur.value = (0.012 + 0.09 * tip.z) * this.width;
    uniforms.depth.value = step < 4 ? 0.62 * Math.min(1, tip.z * 6) : 0;
  }

  dispose(): void {
    this.sheet.dispose();
    this.marks.dispose();
    this.paper.dispose();
    this.ink.dispose();
  }
}
