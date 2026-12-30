import {
  BufferAttribute,
  BufferGeometry,
  Color,
  DoubleSide,
  Group,
  LineBasicMaterial,
  LineSegments,
  Mesh,
  ShaderMaterial,
} from 'three';

/**
 * A sheet of paper that folds into a plane. Each half has six corners:
 * the nose, the tail and the keel along the middle, then the wing tip, a point
 * on the front edge, and the corner that folds in first.
 */
type Corner = [x: number, y: number, z: number];

/** Lying flat. A share of the sheet's width, and of its height for the second number. */
const sheet: Corner[] = [
  [0, 0.5, 0],
  [0, -0.5, 0],
  [0.11, -0.5, 0],
  [0.5, -0.5, 0],
  [0.5, 0.1, 0],
  [0.5, 0.5, 0],
];
/** With its two top corners folded to the middle. */
const kite: Corner[] = [...sheet.slice(0, 5), [0.01, 0.1, 0.012]];
/** Ready to fly. A share of the plane's length. */
const dart: Corner[] = [
  [0, 0.54, 0],
  [0, -0.4, -0.22],
  [0.075, -0.44, 0],
  [0.37, -0.5, 0.06],
  [0.2, -0.02, 0.022],
  [0.06, 0.02, -0.01],
];

const half = [0, 1, 2, 0, 2, 3, 0, 3, 4, 0, 4, 5];
const creases = [0, 1, 0, 2, 0, 3, 1, 2, 2, 3];

const mirrored = (indexes: number[]) => [...indexes, ...indexes.map(index => index + 6)];
const between = (from: number, to: number, value: number) => Math.min(1, Math.max(0, (value - from) / (to - from)));
const ease = (value: number) => value * value * (3 - 2 * value);

const vertexShader = `
varying vec3 vView;
#ifdef SHADOW
attribute float still;
varying vec3 vPlace;
#endif
void main() {
#ifdef SHADOW
  vPlace = vec3(position.xy, still);
#endif
  vec4 view = modelViewMatrix * vec4(position, 1.0);
  vView = view.xyz;
  gl_Position = projectionMatrix * view;
}`;

const fragmentShader = `
uniform vec3 front;
uniform vec3 back;
uniform vec3 shade;
varying vec3 vView;
#ifdef SHADOW
uniform vec2 shadow[3];
uniform float blur;
uniform float depth;
varying vec3 vPlace;
/** How far this place is inside of an edge of the shadow. */
float inside(vec2 from, vec2 to) {
  vec2 along = normalize(to - from);
  return along.x * (vPlace.y - from.y) - along.y * (vPlace.x - from.x);
}
#endif
void main() {
  vec3 color = gl_FrontFacing ? front : back;
  vec3 normal = normalize(cross(dFdx(vView), dFdy(vView)));
  float light = dot(normal, normalize(vec3(-0.45, 0.55, 0.7))) - 0.7;
  vec3 shaded = mix(color, color * shade, clamp(-light * 1.15, 0.0, 1.0));
  vec3 lit = mix(shaded, vec3(1.0), clamp(light * 1.9, 0.0, 0.8));
#ifdef SHADOW
  vec2 first = shadow[1] - shadow[0];
  vec2 second = shadow[2] - shadow[0];
  float way = sign(first.x * second.y - first.y * second.x);
  float deep = min(min(way * inside(shadow[0], shadow[1]), way * inside(shadow[1], shadow[2])), way * inside(shadow[2], shadow[0]));
  lit = mix(lit, lit * shade, vPlace.z * depth * smoothstep(-blur, blur, deep));
#endif
  gl_FragColor = vec4(lit, 1.0);
}`;

/** Shown as it is written, without any color conversion. */
export const paint = (color: string): Color => new Color().setStyle(color, '');

/** Every fold catches the light on its own. A sheet facing you shows its exact color. */
export const surface = (front: string, back = front, shade = '#8599c7', hasShadow = false): ShaderMaterial =>
  new ShaderMaterial({
    uniforms: {
      front: {value: paint(front)},
      back: {value: paint(back)},
      shade: {value: paint(shade)},
      ...(hasShadow && {shadow: {value: []}, blur: {value: 1}, depth: {value: 0}}),
    },
    defines: hasShadow ? {SHADOW: ''} : {},
    vertexShader,
    fragmentShader,
    side: DoubleSide,
    polygonOffset: true,
    polygonOffsetFactor: 1,
    polygonOffsetUnits: 1,
  });

export class Paper {
  readonly object = new Group();
  private readonly positions = new BufferAttribute(new Float32Array(12 * 3), 3);
  private readonly surface: ShaderMaterial;
  private readonly lines: LineBasicMaterial;

  constructor(
    color: string,
    private readonly length: number,
    /** The size of the sheet it is folded from. */
    private readonly box = {width: length, height: length * 1.3},
  ) {
    this.surface = surface(color);
    this.lines = new LineBasicMaterial({color: paint(color).multiplyScalar(0.42), transparent: true, opacity: 0.75});

    const faces = new BufferGeometry().setAttribute('position', this.positions).setIndex(mirrored(half));
    const edges = new BufferGeometry().setAttribute('position', this.positions).setIndex(mirrored(creases));
    const mesh = new Mesh(faces, this.surface);
    const outline = new LineSegments(edges, this.lines);
    mesh.frustumCulled = outline.frustumCulled = false;
    this.object.add(mesh, outline);
    this.fold(1);
  }

  /** 0 is a flat sheet and 1 is a plane. */
  fold(share: number): void {
    const {width, height} = this.box;
    const first = ease(between(0, 0.36, share));
    const second = ease(between(0.26, 1, share));
    const size = 1 - 0.1 * first;
    for (let index = 0; index < 6; index += 1) {
      const flat = [sheet, kite].map(shape => shape[index]);
      // A folded corner swings up and over, not through the paper.
      const swing = index === 5 ? Math.sin(Math.PI * first) * 0.36 : 0;
      const wing = index === 3 || index === 4 ? Math.sin(Math.PI * second) * 0.22 : 0;
      const at = (axis: number, scale: number) =>
        (flat[0][axis] + (flat[1][axis] - flat[0][axis]) * first) * scale * size * (1 - second) +
        dart[index][axis] * this.length * second;
      const x = at(0, width);
      const y = at(1, height);
      const z = at(2, width) + (swing + wing * (1 - second)) * width * size;
      this.positions.setXYZ(index, x, y, z);
      this.positions.setXYZ(index + 6, -x, y, z);
    }
    this.positions.needsUpdate = true;
    this.lines.opacity = 0.75 * between(0.05, 0.5, share);
  }

  dispose(): void {
    for (const part of this.object.children as (Mesh | LineSegments)[]) part.geometry.dispose();
    this.surface.dispose();
    this.lines.dispose();
  }
}
