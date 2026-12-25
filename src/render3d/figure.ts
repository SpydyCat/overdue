// People and guard dogs in the live 3D view (stage.ts). Each is a jointed model that follows its
// character's Phaser container: the game still moves, turns, hides and stacks that, and the hit zones
// stay the flat shapes of logic/body.ts, an invisible layer the model is drawn under. The model is
// posed every frame from what the character is doing: arms down at the sides standing empty-handed,
// a walk or run that steps the way they are going, a crouch when sneaking, the gun they really carry
// (heldGun.ts) held ready or up to the eye and never quite level, recoil, a melee swing, a throw, a
// reload, hands up, cowering, tied up sitting, a fall when they die. Wounded zones turn blood red.
// Rendering only.
//
// Built in game axes (x where they face, y to their right, z up, 1 unit = 1 game px), then turned
// into three's (y up the screen) by bake.ts. Inside this file vectors are in three's axes; G() makes
// one from game axes.
import * as THREE from 'three';
import { buildHead, EYE } from '../art3d/people';
import type { Model } from '../art3d/toon';
import { shade, type Tone } from '../art3d/tone';
import { DOG_LOOK, type Look } from '../data/looks';
import { bake, type ZoneOf } from './bake';
import { badgeGeom, bluntGeom, knifeGeom, ropeGeom, shieldFlatGeom, shieldGeom } from './items';
import { EyeGlow } from './eyes';
import { gunLean, type V3 } from './gunHold';
import { heldGun, lyingGun, type HeldGun } from './heldGun';
import type { ReloadLook } from '../logic/firearm';
import type { Build } from '../logic/weapons';
import { reloadPose, type HandAt } from './reload';
import { setHurt, toonMaterial } from './materials';
import { Stage3D } from './stage';
import { thinMaterial } from './things';
import { CONFIG } from '../config';
import { hiddenFromCameras } from '../ui/resolution';

export type FigurePose = 'stand' | 'dead' | 'down' | 'tied' | 'surrender' | 'cower';
export type Hold = 'none' | 'pistol' | 'rifle' | 'knife' | 'blunt';

/** What a character is doing this frame, as far as their body shows it. */
export interface Act {
  pose: FigurePose;
  hold: Hold;
  /** The gun they hold (hold 'pistol' or 'rifle'), or that lies by them when they are down. */
  gun: Build | null;
  /** 0..1: the gun brought up to the eye. */
  aim: number;
  sneak: boolean;
  sprint: boolean;
  /** A reload under way (null: none). */
  reload: ReloadLook | null;
  /** Wounded zone ids (config body.zones, body.dogZones). */
  hurt: readonly string[];
  shield: { arc: number; up: boolean } | null;
  /** A keycard clipped on: its colour. */
  badge: number | null;
}

export const STILL: Act = { pose: 'stand', hold: 'none', gun: null, aim: 0, sneak: false, sprint: false, reload: null, hurt: [], shield: null, badge: null };

/** The Phaser object a figure stands in for (a Container): where it is, which way it faces, whether it shows. */
export interface Follow {
  x: number;
  y: number;
  rotation: number;
  visible: boolean;
  scaleX: number;
  depth: number;
  /** Cameras that do not draw it (a split screen hides a figure from views that cannot see it). */
  cameraFilter?: number;
}

/** Stage layers: bodies on the floor go under the living, with the furniture. */
export const LAYER_FLOOR = 0;
export const LAYER_BODIES = 1;
/** Phaser depth below which a figure lies with the furniture (dead and downed views sit at 2). */
const FLOOR_DEPTH = 4;

const G = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, -y, z);
const X = new THREE.Vector3(1, 0, 0);
const Y = new THREE.Vector3(0, 1, 0);
const Z = new THREE.Vector3(0, 0, 1);
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const smooth = (t: number) => {
  const u = clamp(t, 0, 1);
  return u * u * (3 - 2 * u);
};
const _e = new THREE.Euler();
/** A turn from game angles: yaw (clockwise on screen), pitch (lean forward), roll (lean right). */
function quat(out: THREE.Quaternion, yaw: number, pitch: number, roll: number): THREE.Quaternion {
  return out.setFromEuler(_e.set(roll, pitch, -yaw, 'ZYX'));
}

// ---------------------------------------------------------------- geometry

const geoms = new Map<string, THREE.BufferGeometry>();
function geom(key: string, zone: ZoneOf, partBase: number, build: (m: Model) => void, matrix?: THREE.Matrix4): THREE.BufferGeometry {
  let g = geoms.get(key);
  if (!g) {
    g = bake(build, { zone, partBase, matrix }) ?? new THREE.BufferGeometry();
    geoms.set(key, g);
  }
  return g;
}

/** Each zone a bit in the hurt mask (bit 0 is "no zone"). */
class Zones {
  constructor(readonly ids: readonly string[]) {}
  bit(id: string): number {
    return this.ids.indexOf(id) + 1;
  }
  mask(hurt: readonly string[]): number {
    let m = 0;
    for (const id of hurt) {
      const b = this.bit(id);
      if (b > 0) m += 2 ** b;
    }
    return m;
  }
}

const HUMAN = new Zones(['legL', 'legR', 'stomach', 'chest', 'armL', 'armR', 'head']);
const DOG = new Zones(['legFL', 'legFR', 'legBL', 'legBR', 'tail', 'stomach', 'chest', 'head', 'snout']);

// The skeleton, game px. The hip joints, then the waist above them, the shoulders and neck on the torso.
const HIP_Z = 26.5;
const HIP_Y = 4.2;
const WAIST = 4.5;
// Wide enough that arms hanging at the sides clear the chest: from above they are under the shoulders.
const SHOULDER_Y = 11;
const SHOULDER_Z = 11.9;
const NECK_Z = 15.5;
const UPPER = 11;
const FORE = 10.5;
const THIGH = 12.6;
const SHIN = 12.4;
const ANKLE_Z = 2.6;
const HEAD_C: [number, number, number] = [0.6, 0, 5.2];
const HEAD_K = 1.04;
const HEAD_SCALE = new THREE.Matrix4().makeScale(HEAD_K, HEAD_K, HEAD_K);
/** The eyes in the head mesh's own frame (three axes), left then right. */
const EYES_AT = [-1, 1].map((s) => G((HEAD_C[0] + EYE[0]) * HEAD_K, s * EYE[1] * HEAD_K, (HEAD_C[2] + EYE[2]) * HEAD_K));

/** A collar stood up round the neck, open at the throat: a C seen from above, flaring a little. */
function collarRing(m: Model, tone: Tone): void {
  const out: [number, number][] = [];
  const inn: [number, number][] = [];
  const open = 0.75; // radians either side of straight ahead
  for (let i = 0; i <= 16; i++) {
    const a = open + ((2 * Math.PI - 2 * open) * i) / 16;
    out.push([0.2 + 4.3 * Math.cos(a), 4.5 * Math.sin(a)]);
    inn.push([0.2 + 3.3 * Math.cos(a), 3.5 * Math.sin(a)]);
  }
  m.prism([...out, ...inn.reverse()], 13.4, 3.6, tone);
}

/**
 * The body parts, each a geometry of its own (they move apart). Built to read as a grown man from
 * above and from the side: a chest broad at the shoulders and narrow at the waist, the shoulders
 * part of it (not balls stuck on), limbs thick at the top and thin at the wrist and ankle, gloved
 * fists, boots with a sole. As wide as the flat hit zones under them (logic/body.ts).
 */
function humanParts(look: Look) {
  const k = (name: string) => `${look.id}:${name}`;
  const top = look.top;
  const torsoZone: ZoneOf = (p) => {
    const gy = -p.y;
    if (Math.abs(gy) > 8.2) return HUMAN.bit(gy < 0 ? 'armL' : 'armR');
    return ((p.x + 1.5) / 5) ** 2 + (gy / 8) ** 2 <= 1 ? HUMAN.bit('chest') : HUMAN.bit('stomach');
  };
  const side = (s: 'L' | 'R') => (s === 'L' ? -1 : 1);
  return {
    pelvis: geom(k('pelvis'), HUMAN.bit('stomach'), 0, (m) => {
      m.box(0, 0, -3.4, 9.4, 13.8, 8.8, look.legs, { r: 3, top: [1.04, 1.02] });
    }),
    torso: geom(k('torso'), torsoZone, 10, (m) => {
      // The belly (a jacket hangs on over the hips), then the chest, broad at the shoulders and a
      // little forward, then the shoulders and the slope from them up to the neck: one part, no seams.
      // The belly reaches up inside the chest, as wide as it where they meet, so no ridge shows.
      if (look.jacket) m.box(0, 0, -5.6, 10.4, 15.4, 13.2, top, { r: 3.2, top: [0.949, 0.966] });
      else m.box(0, 0, -2.4, 9.8, 14.6, 10, top, { r: 3, top: [1.03, 1.04] });
      m.box(0.1, 0, 4.4, 10, 15, 10.4, top, { r: 3.6, top: [1.06, 1.2], lean: 0.4 });
      // The shoulders slope from the neck out over the tops of the arms.
      for (const s of [-1, 1]) m.ball(-0.2, s * 8.6, SHOULDER_Z - 0.5, 3.6, 4.4, 3.2, top);
      m.ball(-0.5, 0, 13.2, 4, 6, 2.5, top);
      if (look.belt !== undefined && !look.jacket) {
        m.part();
        m.box(0, 0, -1.8, 10, 14.6, 1.8, look.belt, { r: 2.4 });
        m.part();
        m.box(4.9, 0, -1.6, 0.7, 2, 1.4, 0.55, { r: 0.2 });
      }
      if (look.vest !== undefined) {
        // A plate carrier: front and back plates, straps over the shoulders, a band round the sides.
        m.part();
        m.box(4.6, 0, 2, 3, 11.6, 11.6, look.vest, { r: 1, top: [1, 0.96], lean: 0.3 });
        m.box(-4.6, 0, 2.4, 3, 11.6, 11, look.vest, { r: 1 });
        for (const s of [-1, 1]) {
          m.box(0, s * 5.6, 14.2, 11.6, 2.6, 1.6, look.vest, { r: 0.7 });
          m.box(0, s * 7.5, 2.2, 7.4, 1.6, 6.6, look.vest, { r: 0.6 });
        }
        if (look.pouches !== undefined) {
          // Magazines low on the front plate, standing out only a little.
          for (const y of [-3, 0, 3]) {
            m.part();
            m.box(6.7, y, 2.4, 1.6, 2.5, 5, look.pouches, { r: 0.45 });
          }
        }
      }
      if (look.pack !== undefined) {
        m.part();
        // Against the back plate of a vest, or straight against their back.
        m.box(look.vest !== undefined ? -7.8 : -5.9, 0, 0.5, 4.2, 10.4, 12.5, look.pack, { r: 1.4, top: [0.9, 0.95] });
      }
      if (look.collar !== undefined) {
        m.part();
        m.prism([[3.4, -2.6], [6.3, 0], [3.4, 2.6]], 12.6, 2.6, shade(top, 0.08));
        m.part();
        m.box(5.6, 0, 4, 1, 1.5, 9.8, look.collar, { r: 0.35, top: [1, 0.75], lean: 0.5 });
      }
      if (look.collarUp) {
        m.part();
        collarRing(m, shade(top, -0.04));
      }
    }),
    head: (hat: boolean) =>
      geom(
        k(hat ? 'head-hat' : 'head'),
        HUMAN.bit('head'),
        30,
        (m) => {
          m.limb([0, 0, -1.5], [0.4, 0, 2.5], 2.75, look.skin, 2.5);
          m.part();
          buildHead(m, look, HEAD_C, hat);
        },
        HEAD_SCALE,
      ),
    upper: (s: 'L' | 'R') =>
      geom(k(`upper${s}`), HUMAN.bit(`arm${s}`), side(s) < 0 ? 50 : 55, (m) => {
        m.limb([0, 0, 0], [UPPER, 0, 0], 3.1, look.sleeves ?? top, 2.7);
      }),
    fore: (s: 'L' | 'R') =>
      geom(k(`fore${s}`), HUMAN.bit(`arm${s}`), side(s) < 0 ? 60 : 65, (m) => {
        m.limb([0, 0, 0], [FORE - 2, 0, 0], 2.75, look.sleeves ?? top, 2.15);
        m.part();
        // A fist (round about its own length, so it looks the same however the forearm rolls).
        m.ball(FORE - 0.1, 0, 0, 2.25, 1.85, 1.85, look.hands ?? look.skin);
      }),
    thigh: (s: 'L' | 'R') =>
      geom(k(`thigh${s}`), HUMAN.bit(`leg${s}`), side(s) < 0 ? 70 : 75, (m) => {
        m.limb([0, 0, 0], [THIGH, 0, 0], 4, look.legs, 3.1);
      }),
    shin: (s: 'L' | 'R') =>
      geom(k(`shin${s}`), HUMAN.bit(`leg${s}`), side(s) < 0 ? 80 : 85, (m) => {
        m.limb([0, 0, 0], [SHIN, 0, 0], 3.15, look.legs, 2.45);
      }),
    foot: (s: 'L' | 'R') =>
      geom(k(`foot${s}`), HUMAN.bit(`leg${s}`), side(s) < 0 ? 90 : 95, (m) => {
        // The boot: a shaft round the ankle, the upper, and a sole a shade darker.
        m.cyl(0, 0, -1.4, 2.65, 4.4, look.boots, { seg: 16 });
        m.box(2, 0, -ANKLE_Z + 0.8, 7.4, 4, 2.6, look.boots, { r: 1.1, top: [0.94, 0.9] });
        m.part();
        m.box(2, 0, -ANKLE_Z, 7.9, 4.3, 0.9, shade(look.boots, -0.05), { r: 0.4 });
      }),
  };
}

// ---------------------------------------------------------------- two-bone IK

const _d = new THREE.Vector3();
const _p = new THREE.Vector3();

/**
 * Where the middle joint goes (elbow, knee) for a limb from `a` reaching for `t`, bones l1 and l2,
 * bending toward `pole`. `end` gets the point actually reached (short of `t` if it is too far).
 */
function ik(a: THREE.Vector3, t: THREE.Vector3, l1: number, l2: number, pole: THREE.Vector3, joint: THREE.Vector3, end: THREE.Vector3): void {
  _d.subVectors(t, a);
  let d = _d.length();
  if (d < 1e-4) {
    _d.set(0, 0, -1);
    d = 1e-4;
  } else _d.divideScalar(d);
  const dc = clamp(d, Math.abs(l1 - l2) + 0.01, l1 + l2 - 0.001);
  end.copy(a).addScaledVector(_d, dc);
  const x = (l1 * l1 - l2 * l2 + dc * dc) / (2 * dc);
  const h = Math.sqrt(Math.max(0, l1 * l1 - x * x));
  _p.copy(pole).addScaledVector(_d, -pole.dot(_d));
  if (_p.lengthSq() < 1e-6) {
    // The pole lies along the limb: bend any way across it.
    _p.set(_d.y, -_d.x, 0);
    if (_p.lengthSq() < 1e-6) _p.set(1, 0, 0);
  }
  _p.normalize();
  joint.copy(a).addScaledVector(_d, x).addScaledVector(_p, h);
}

/** How far a hand gets from the shoulder, holding on to something. */
const REACH = UPPER + FORE - 0.8;

/** Bring `p`, a hand's hold on a gun that runs along `axis`, back along the gun until the arm reaches it. */
function withinReach(p: THREE.Vector3, shoulder: THREE.Vector3, axis: THREE.Vector3): void {
  _d.subVectors(p, shoulder);
  const over = _d.lengthSq() - REACH * REACH;
  if (over <= 0) return;
  const along = _d.dot(axis);
  p.addScaledVector(axis, Math.sqrt(Math.max(0, along * along - over)) - along);
}

/** Lay a bone mesh (built along +x from its origin) from `a` to `b`. */
function bone(mesh: THREE.Object3D, a: THREE.Vector3, b: THREE.Vector3): void {
  mesh.position.copy(a);
  _d.subVectors(b, a);
  if (_d.lengthSq() < 1e-8) return;
  mesh.quaternion.setFromUnitVectors(X, _d.normalize());
}

// ---------------------------------------------------------------- figures

let serial = 0;

/** A figure: follows a Phaser object, tracks how it moves, owns a material (for its wounds). */
abstract class Figure {
  readonly root = new THREE.Group();
  /** Tumbles the whole body over (a fall), inside root. */
  protected readonly body = new THREE.Group();
  protected readonly mat: THREE.ShaderMaterial;
  protected layer = LAYER_BODIES;
  protected time = 0;
  protected speed = 0;
  /** Which way they are moving, in their own frame (x ahead, y to the right), smoothed. */
  protected move = { x: 1, y: 0 };
  protected walked = 0;
  private last: { x: number; y: number } | null = null;
  protected followed: Follow | null = null;
  private readonly place = () => this.placeAt();
  private hurtMask = -1;
  protected flinch = 0;
  /** The fall: pitch (back -, forward +), roll, lift and slide (game x, y) toward a target. */
  protected tumble = { from: [0, 0, 0, 0, 0], to: [0, 0, 0, 0, 0], now: [0, 0, 0, 0, 0], t: 1, dur: 0.45, fall: true };
  private alive = true;

  constructor(
    protected readonly stage: Stage3D,
    private readonly zones: Zones,
  ) {
    this.mat = stage.own(toonMaterial('top', { hurt: true, id: (serial++ * 37) % 251 }));
    this.body.matrixAutoUpdate = false;
    this.root.add(this.body);
    this.root.visible = false;
    stage.beforeRender.add(this.place);
  }

  /** Shown in at least one view: alive (or lying there) and the followed object shown. */
  protected shown = false;

  /**
   * Stand where the followed object is now, shown if it is (just before the 3D view is drawn), and
   * not in a view whose camera it is kept out of (a split screen: a view that cannot see them).
   */
  private placeAt(): void {
    const f = this.followed;
    if (!f) return;
    this.shown = f.visible && this.alive;
    this.root.visible = this.shown && !((f.cameraFilter ?? 0) & this.stage.viewBit);
    this.root.position.set(f.x, -f.y, 0);
    this.root.rotation.z = -f.rotation;
    this.root.scale.setScalar(f.scaleX || 1);
    const layer = f.depth < FLOOR_DEPTH ? LAYER_FLOOR : LAYER_BODIES;
    if (layer !== this.layer) {
      this.layer = layer;
      Stage3D.setLayer(this.root, layer);
    }
  }

  protected mesh(g: THREE.BufferGeometry, parent: THREE.Object3D = this.body): THREE.Mesh {
    const m = new THREE.Mesh(g, this.mat);
    parent.add(m);
    return m;
  }

  /** Put it on the stage (after every mesh is made: the layer is set on what is there). */
  protected show(): void {
    this.stage.add(this.root, this.layer);
  }

  /** Follow `f` and measure the move since last frame. False if it is hidden (no need to pose it). */
  protected follow(dt: number, f: Follow): boolean {
    this.time += dt;
    this.followed = f;
    let dist = 0;
    if (this.last) {
      const dx = f.x - this.last.x;
      const dy = f.y - this.last.y;
      dist = Math.hypot(dx, dy);
      if (dist > 48) dist = 0; // put somewhere, not walked
      else if (dist > 0.01) {
        const c = Math.cos(f.rotation);
        const s = Math.sin(f.rotation);
        const k = 1 - Math.exp(-dt * 12);
        this.move.x += ((dx * c + dy * s) / dist - this.move.x) * k;
        this.move.y += ((-dx * s + dy * c) / dist - this.move.y) * k;
        const l = Math.hypot(this.move.x, this.move.y) || 1;
        this.move.x /= l;
        this.move.y /= l;
      }
    }
    this.last = { x: f.x, y: f.y };
    const v = dt > 0 ? dist / dt : 0;
    this.speed += (v - this.speed) * (1 - Math.exp(-dt * 14));
    this.walked += dist;
    return f.visible;
  }

  /** Paint the wounded zones; a new wound makes them flinch. */
  protected wound(hurt: readonly string[]): void {
    const m = this.zones.mask(hurt);
    if (m === this.hurtMask) return;
    if (this.hurtMask >= 0 && (m & ~this.hurtMask) !== 0) this.flinch = 1;
    this.hurtMask = m;
    setHurt(this.mat, m);
  }

  /** Head for the given tumble (pitch, roll, lift, slideX, slideY): falling accelerates, getting up eases. */
  protected tumbleTo(to: readonly number[], dt: number): void {
    const tb = this.tumble;
    if (to.some((v, i) => Math.abs(v - tb.to[i]) > 1e-6)) {
      tb.from = [...tb.now];
      tb.to = [...to];
      tb.t = 0;
      tb.fall = Math.abs(to[0]) + Math.abs(to[1]) > Math.abs(tb.now[0]) + Math.abs(tb.now[1]);
      tb.dur = tb.fall ? 0.45 : 0.7;
    }
    tb.t = Math.min(1, tb.t + dt / tb.dur);
    const u = tb.fall ? tb.t * tb.t : smooth(tb.t);
    for (let i = 0; i < 5; i++) tb.now[i] = tb.from[i] + (tb.to[i] - tb.from[i]) * u;
    const [pitch, roll, lift, sx, sy] = tb.now;
    const m = this.body.matrix;
    m.makeRotationY(pitch);
    if (roll) m.premultiply(new THREE.Matrix4().makeRotationX(roll));
    m.setPosition(sx, -sy, lift);
    this.body.matrixWorldNeedsUpdate = true;
  }

  destroy(): void {
    this.alive = false;
    this.stage.beforeRender.delete(this.place);
    this.root.removeFromParent();
  }
}

// Pose parameters, eased toward a target each frame. Vectors are game axes in the body's own frame.
const P = {
  pelX: 0, pelY: 1, pelZ: 2, pelYaw: 3, pelRoll: 4,
  tYaw: 5, tPitch: 6, tRoll: 7, hYaw: 8, hPitch: 9,
  hL: 10, hR: 13, eL: 16, eR: 19, fL: 22, fR: 25, kL: 28, kR: 31,
  toeL: 34, toeR: 35, iYaw: 36, iPitch: 37, iRoll: 38,
  sup: 39, onHead: 40, swingArms: 41, relo: 42,
} as const;
const N = 43;

function set3(a: Float32Array, i: number, x: number, y: number, z: number): void {
  a[i] = x;
  a[i + 1] = y;
  a[i + 2] = z;
}

const _q = new THREE.Quaternion();
const qp = new THREE.Quaternion();
const qt = new THREE.Quaternion();
const qh = new THREE.Quaternion();
const qi = new THREE.Quaternion();
const v = Array.from({ length: 16 }, () => new THREE.Vector3());

/** A person. */
export class HumanFigure extends Figure {
  private readonly pelvis: THREE.Mesh;
  private readonly torso: THREE.Mesh;
  private readonly head: THREE.Mesh;
  private readonly upper: [THREE.Mesh, THREE.Mesh];
  private readonly fore: [THREE.Mesh, THREE.Mesh];
  private readonly thigh: [THREE.Mesh, THREE.Mesh];
  private readonly shin: [THREE.Mesh, THREE.Mesh];
  private readonly foot: [THREE.Mesh, THREE.Mesh];
  private readonly item: THREE.Mesh;
  private readonly shieldUp: THREE.Mesh;
  private readonly shieldFlat: THREE.Mesh;
  private readonly badge: THREE.Mesh;
  private readonly rope: THREE.Mesh;
  private readonly parts: ReturnType<typeof humanParts>;
  private readonly cur = new Float32Array(N);
  private readonly tgt = new Float32Array(N);
  private readonly fin = new Float32Array(N);
  private started = false;
  /** Each their own way of holding a gun, -1 to 1. */
  private readonly habit: number;
  private phase = 0;
  private gait = 0;
  private kickT = 0;
  private swingT = -1;
  private swingKind: 'cut' | 'stab' = 'cut';
  private throwT = -1;
  private reloading: ReloadLook = { t: 1, kind: 'mag', rounds: 0 };
  /** The magazine while it is out of the gun, and the empty one falling to the floor. */
  private readonly magazine: THREE.Mesh;
  private readonly emptyMag: THREE.Mesh;
  private magWas: 'gun' | 'hand' | 'none' = 'gun';
  private emptyFor = 0;
  private emptyFall = 0;
  private aim = 0;
  private hat = true;
  private itemKind: Hold = 'none';
  /** The gun in hand (null: none, or something else is). */
  private gun: HeldGun | null = null;
  /** Their gun on the floor beside them, when they are down. */
  private readonly laid: THREE.Mesh;
  private shieldArc = 0;
  private badgeColor: number | null = null;
  /** Which way they fall and fling their arms (a coin per person). */
  private readonly flip: number;
  /** The light in a player's eyes (null for everyone else). */
  private readonly eyes: EyeGlow | null = null;
  private readonly drawEyes = () => this.lightEyes();
  private pose: FigurePose = 'stand';

  constructor(stage: Stage3D, look: Look, seed = 0) {
    super(stage, HUMAN);
    this.flip = seed % 2 ? -1 : 1;
    this.habit = Math.sin(seed * 12.9898);
    const p = (this.parts = humanParts(look));
    this.pelvis = this.mesh(p.pelvis);
    this.torso = this.mesh(p.torso);
    this.head = this.mesh(p.head(true));
    this.upper = [this.mesh(p.upper('L')), this.mesh(p.upper('R'))];
    this.fore = [this.mesh(p.fore('L')), this.mesh(p.fore('R'))];
    this.thigh = [this.mesh(p.thigh('L')), this.mesh(p.thigh('R'))];
    this.shin = [this.mesh(p.shin('L')), this.mesh(p.shin('R'))];
    this.foot = [this.mesh(p.foot('L')), this.mesh(p.foot('R'))];
    this.item = this.mesh(new THREE.BufferGeometry());
    this.shieldUp = this.mesh(new THREE.BufferGeometry());
    this.shieldFlat = this.mesh(shieldFlatGeom(), this.root);
    this.shieldFlat.position.copy(G(2, 16, 0));
    this.badge = this.mesh(new THREE.BufferGeometry(), this.torso);
    this.badge.position.copy(G(2.6, -4.2, 14.4));
    this.rope = this.mesh(ropeGeom());
    this.magazine = this.mesh(new THREE.BufferGeometry());
    this.laid = this.mesh(new THREE.BufferGeometry(), this.root);
    this.laid.position.copy(G(6, 21, 0));
    this.laid.rotation.z = 0.5 + 0.5 * this.habit;
    this.emptyMag = new THREE.Mesh(new THREE.BufferGeometry(), this.mat);
    this.stage.add(this.emptyMag, LAYER_FLOOR);
    for (const m of [this.magazine, this.laid, this.emptyMag, this.item, this.shieldUp, this.shieldFlat, this.badge, this.rope]) m.visible = false;
    for (const m of this.thin()) {
      m.material = thinMaterial(stage);
      stage.thin.add(m);
    }
    this.show();
    if (look.eyes !== undefined) {
      this.eyes = new EyeGlow(stage, look.eyes);
      stage.afterRender.add(this.drawEyes);
    }
  }

  /**
   * Light the eyes where the head was just drawn: out when dead, flickering when down. On a split
   * screen they show in the same views as the body (each view's draw lights them again, harmlessly).
   */
  private lightEyes(): void {
    const g = this.eyes;
    if (!g) return;
    if (!this.shown) {
      g.hide();
      return;
    }
    g.hideFrom(this.followed ? hiddenFromCameras(this.followed) : 0);
    const m = this.head.matrixWorld;
    g.draw(
      {
        eyes: [EYES_AT[0].clone().applyMatrix4(m), EYES_AT[1].clone().applyMatrix4(m)],
        forward: new THREE.Vector3(1, 0, 0).transformDirection(m),
        right: G(0, 1, 0).transformDirection(m),
      },
      this.time,
      this.pose === 'dead' ? 0 : this.pose === 'down' ? 0.45 : 1,
    );
  }

  /** The guns and blades of it, which are drawn as thin things (materials.ts ToonOptions). */
  private thin(): THREE.Mesh[] {
    return [this.item, this.magazine, this.laid, this.emptyMag];
  }

  override destroy(): void {
    for (const m of this.thin()) this.stage.thin.delete(m);
    this.stage.afterRender.delete(this.drawEyes);
    this.eyes?.destroy();
    this.emptyMag.removeFromParent();
    super.destroy();
  }

  /**
   * Where the muzzle of the gun in their hands is as last drawn, or what its laser comes out of, if
   * they stood at `at` facing `facing` (game px). Null without a gun in hand (or a laser on it).
   */
  gunPoint(what: 'muzzle' | 'laser', at: { x: number; y: number }, facing: number): { x: number; y: number } | null {
    const p = this.item.visible ? this.gun?.points[what] : null;
    if (!p) return null;
    const q = new THREE.Vector3(...p).applyQuaternion(this.item.quaternion).add(this.item.position).applyMatrix4(this.body.matrix);
    const c = Math.cos(facing);
    const s = Math.sin(facing);
    return { x: at.x + q.x * c + q.y * s, y: at.y + q.x * s - q.y * c };
  }

  /** A shot: the gun kicks. */
  kick(): void {
    this.kickT = 1;
  }

  /** A melee blow: a swing across the front, or a thrust with the gun in hand (a bayonet, a gun butt). */
  swing(kind: 'cut' | 'stab' = this.gun ? 'stab' : 'cut'): void {
    this.swingT = 0;
    this.swingKind = kind;
  }

  /** A throw (a grenade). */
  throw(): void {
    this.throwT = 0;
  }

  /** The pose to head for, and the tumble (pitch, roll, lift, slide x, slide y). */
  private target(a: Float32Array, act: Act): number[] {
    a.fill(0);
    a[P.pelZ] = HIP_Z;
    // Empty-handed and still: arms hang straight down beside the hips, under the shoulders, so from
    // above they are hidden by them (hands out past the shoulders read as thin sticks: spindly).
    set3(a, P.hL, 1.5, -11.6, 22);
    set3(a, P.hR, 1.5, 11.6, 22);
    set3(a, P.eL, -1, -0.1, 0);
    set3(a, P.eR, -1, 0.1, 0);
    set3(a, P.fL, 0.5, -4.8, ANKLE_Z);
    set3(a, P.fR, 0.5, 4.8, ANKLE_Z);
    set3(a, P.kL, 1, -0.15, 0);
    set3(a, P.kR, 1, 0.15, 0);
    a[P.swingArms] = 1;
    const f = this.flip;
    switch (act.pose) {
      case 'dead':
        // On their back, one arm flung up past the head, the other out to the side.
        a[P.pelX] = -1;
        set3(a, P.hL, -4.5, -19.5, f > 0 ? 55 : 33);
        set3(a, P.hR, -4.5, 19.5, f > 0 ? 33 : 55);
        set3(a, P.eL, -1, -0.3, 0);
        set3(a, P.eR, -1, 0.3, 0);
        set3(a, P.fL, -4, -7.5, 1.5);
        set3(a, P.fR, -4, 6.5, 1);
        a[P.hYaw] = 0.6 * f;
        a[P.hPitch] = -0.3;
        a[P.swingArms] = 0;
        return [-Math.PI / 2, 0, 6.5, 26, 0];
      case 'down':
        a[P.pelX] = 1;
        set3(a, P.hL, 5, -9, 56);
        set3(a, P.hR, 5, 9, 56);
        set3(a, P.eL, 1, -0.6, 0);
        set3(a, P.eR, 1, 0.6, 0);
        set3(a, P.fL, 4, -6, 1.5);
        set3(a, P.fR, 4, 6, 1.5);
        a[P.toeL] = a[P.toeR] = 1.4;
        a[P.hYaw] = 1.2 * f;
        a[P.swingArms] = 0;
        return [Math.PI / 2, 0, 6.5, -26, 0];
      case 'tied':
        a[P.pelZ] = 7;
        a[P.pelX] = -1;
        a[P.tPitch] = -0.08;
        set3(a, P.fL, 14, -5, ANKLE_Z);
        set3(a, P.fR, 13, 5.5, ANKLE_Z);
        set3(a, P.kL, 0.2, -0.2, 1);
        set3(a, P.kR, 0.2, 0.2, 1);
        set3(a, P.hL, -8.5, -2.6, 13);
        set3(a, P.hR, -8.5, 2.6, 13);
        set3(a, P.eL, -0.4, -1, 0);
        set3(a, P.eR, -0.4, 1, 0);
        a[P.swingArms] = 0;
        return [0, 0, 0, 0, 0];
      case 'surrender':
        // Hands up by the head, elbows out wide: from above, a W.
        set3(a, P.hL, 3, -10.5, 57);
        set3(a, P.hR, 3, 10.5, 57);
        set3(a, P.eL, 0.2, -1, -0.5);
        set3(a, P.eR, 0.2, 1, -0.5);
        a[P.swingArms] = 0;
        return [0, 0, 0, 0, 0];
      case 'cower':
        a[P.pelZ] = 14;
        a[P.pelX] = -3;
        a[P.tPitch] = 0.55;
        a[P.hPitch] = 0.4;
        a[P.onHead] = 1;
        set3(a, P.eL, 0.6, -1, 0);
        set3(a, P.eR, 0.6, 1, 0);
        set3(a, P.fL, 2, -6, ANKLE_Z);
        set3(a, P.fR, 2, 6, ANKLE_Z);
        set3(a, P.kL, 1, -0.4, 0.3);
        set3(a, P.kR, 1, 0.4, 0.3);
        a[P.swingArms] = 0;
        return [0, 0, 0, 0, 0];
    }
    // On their feet.
    if (act.sneak) {
      a[P.pelZ] = HIP_Z - 5;
      a[P.pelX] = -1;
      a[P.tPitch] = 0.28;
      a[P.hPitch] = -0.25;
      set3(a, P.fL, 0.5, -5.4, ANKLE_Z);
      set3(a, P.fR, 0.5, 5.4, ANKLE_Z);
      set3(a, P.kL, 1, -0.3, 0);
      set3(a, P.kR, 1, 0.3, 0);
      set3(a, P.hL, 6, -11.5, 26);
      set3(a, P.hR, 6, 11.5, 26);
    } else if (act.sprint) {
      a[P.tPitch] = 0.2;
      a[P.hPitch] = -0.15;
    }
    const aim = this.aim;
    if (act.gun && (act.hold === 'pistol' || act.hold === 'rifle')) {
      const { lean, dip } = gunLean(aim, act.sprint, this.habit, this.time);
      a[P.iRoll] = -lean;
      a[P.iPitch] = -dip;
    }
    if (act.shield?.up) {
      set3(a, P.hL, 12.5, -3.5, 30);
      set3(a, P.hR, 12, 4.5, 30);
      set3(a, P.eL, 0, -1, -0.4);
      set3(a, P.eR, 0, 1, -0.4);
      a[P.swingArms] = 0;
    } else if (act.hold === 'pistol') {
      a[P.swingArms] = 0;
      set3(a, P.eL, 0, -1, -0.6);
      set3(a, P.eR, 0, 1, -0.6);
      a[P.sup] = 1;
      if (act.sprint) {
        set3(a, P.hR, 9, 6, 30);
        a[P.iPitch] -= 0.3;
        a[P.sup] = 0.4;
      } else set3(a, P.hR, 12 + 4 * aim, 2.5 - 1.3 * aim, 36 + 7 * aim);
      set3(a, P.hL, 11, -2, 36);
    } else if (act.hold === 'rifle') {
      a[P.swingArms] = 0;
      a[P.tYaw] = 0.45;
      a[P.hYaw] = -0.45;
      set3(a, P.eL, 0, -0.4, -1);
      set3(a, P.eR, -0.2, 1, -0.2);
      a[P.sup] = 1;
      // The butt in front of the shoulder: the longer the stock, the further out the hand.
      const out = clamp(4 + (this.gun?.points.behind ?? 7), 10, 14);
      if (act.sprint) {
        set3(a, P.hR, out - 3, 5.5, 33);
        a[P.iYaw] = -0.55;
        a[P.tYaw] = 0.2;
      } else {
        set3(a, P.hR, out, 5.5 - 1.7 * aim, 36 + 6.5 * aim);
        a[P.iYaw] = -0.1 + 0.05 * aim;
      }
      set3(a, P.hL, 12, -2, 35);
    } else if (act.hold === 'knife' || act.hold === 'blunt') {
      a[P.swingArms] = 0.2;
      set3(a, P.hR, 11, 7.5, 36);
      a[P.iYaw] = 0.35;
      a[P.iPitch] = 0.2;
      set3(a, P.hL, 9, -6, 39);
      set3(a, P.eL, 0, -1, -1);
      set3(a, P.eR, 0, 1, -1);
    } else if (act.sprint) {
      // Running empty-handed: elbows bent and tucked in, arms pumping close to the body.
      set3(a, P.hL, 3, -11.2, 33);
      set3(a, P.hR, 3, 11.2, 33);
      set3(a, P.eL, -1, -0.1, -0.5);
      set3(a, P.eR, -1, 0.1, -0.5);
    }
    if (act.reload && (act.hold === 'pistol' || act.hold === 'rifle') && !act.shield?.up) {
      // The gun comes in close to the chest, muzzle up, and they glance down at it.
      a[P.relo] = 1;
      set3(a, P.hR, act.hold === 'rifle' ? 9 : 11.5, 4.5, 38);
      a[P.tYaw] = act.hold === 'rifle' ? 0.2 : 0;
      a[P.iYaw] = -0.18;
      a[P.iPitch] = 0.3;
      a[P.iRoll] = 0; // it leans the other way (solve)
      a[P.hPitch] += 0.3;
      a[P.hYaw] = -0.12;
      a[P.sup] = 1;
    }
    return [0, 0, 0, 0, 0];
  }

  /** The thing in hand: the gun they carry, a blade, a club or nothing. */
  private hold(act: Act): void {
    const armed = act.hold === 'pistol' || act.hold === 'rifle';
    const up = act.pose === 'stand' && !act.shield?.up;
    // A gun goes down with them.
    const down = armed && act.gun && (act.pose === 'dead' || act.pose === 'down') ? lyingGun(act.gun) : null;
    this.laid.visible = !!down;
    if (down) this.laid.geometry = down;
    const gun = up && armed && act.gun ? heldGun(act.gun) : null;
    const kind = !up || (armed && !gun) ? 'none' : act.hold;
    if (gun === this.gun && kind === this.itemKind) return;
    this.itemKind = kind;
    this.gun = gun;
    if (gun) {
      this.item.geometry = gun.body;
      this.magazine.geometry = gun.mag;
    } else if (kind === 'knife') this.item.geometry = knifeGeom();
    else if (kind === 'blunt') this.item.geometry = bluntGeom();
  }

  update(dt: number, f: Follow, act: Act): void {
    if (!this.follow(dt, f)) return;
    this.pose = act.pose;
    this.wound(act.hurt);
    this.aim += (act.aim - this.aim) * (1 - Math.exp(-dt * 14));
    this.hold(act);
    // Gear: the shield, the keycard, the rope.
    if (act.shield) {
      if (act.shield.arc !== this.shieldArc) {
        this.shieldArc = act.shield.arc;
        this.shieldUp.geometry = shieldGeom(act.shield.arc);
      }
      const up = act.shield.up && act.pose === 'stand';
      this.shieldUp.visible = up;
      this.shieldFlat.visible = !up;
    } else this.shieldUp.visible = this.shieldFlat.visible = false;
    if (act.badge !== this.badgeColor) {
      this.badgeColor = act.badge;
      this.badge.visible = act.badge !== null;
      if (act.badge !== null) this.badge.geometry = badgeGeom(act.badge);
    }
    const lying = act.pose === 'dead' || act.pose === 'down';
    if (lying === this.hat) {
      this.hat = !lying;
      this.head.geometry = this.parts.head(this.hat);
    }

    // Ease toward the pose.
    const tum = this.target(this.tgt, act);
    if (!this.started) {
      this.cur.set(this.tgt);
      this.started = true;
    }
    const k = 1 - Math.exp(-dt * (lying ? 9 : 12));
    for (let i = 0; i < N; i++) this.cur[i] += (this.tgt[i] - this.cur[i]) * k;
    this.tumbleTo(tum, dt);
    const a = this.fin;
    a.set(this.cur);

    // The walk: feet step along the way they move, hips sway, empty hands swing.
    const standing = act.pose === 'stand';
    const want = standing ? clamp((this.speed - 10) / 60, 0, 1) : 0;
    this.gait += (want - this.gait) * (1 - Math.exp(-dt * 9));
    // Steps a second, rising with speed as people's do (about 2 walking, 3 and a bit running),
    // rather than a step every so many px, which at game speeds had the legs going like pistons.
    // The feet swing as far as a stride can reach and slide the rest, which from above is unseen.
    const cadence = clamp(1.4 + this.speed * 0.008, 1.6, 3.4);
    if (standing && this.speed > 1) this.phase += cadence * Math.PI * dt;
    const g = this.gait;
    if (g > 0.001) {
      const s = Math.sin(this.phase);
      const c = Math.cos(this.phase);
      const amp = Math.min(act.sneak ? 9 : 13, this.speed / (2 * cadence)) * g;
      const lift = (act.sneak ? 2.2 : act.sprint ? 5 : 3.6) * g;
      const bob = (act.sprint ? 2.2 : 1.2) * g;
      const { x: mx, y: my } = this.move;
      a[P.fL] += mx * amp * s;
      a[P.fL + 1] += my * amp * s;
      a[P.fL + 2] += Math.max(0, c) * lift;
      a[P.fR] -= mx * amp * s;
      a[P.fR + 1] -= my * amp * s;
      a[P.fR + 2] += Math.max(0, -c) * lift;
      a[P.toeL] += 0.25 * Math.max(0, c) * g;
      a[P.toeR] += 0.25 * Math.max(0, -c) * g;
      a[P.pelZ] += bob * (0.3 - s * s);
      a[P.pelYaw] += 0.12 * g * s * mx;
      a[P.tYaw] -= 0.16 * g * s * mx;
      a[P.pelRoll] += 0.05 * g * c;
      const swing = g * a[P.swingArms];
      if (act.sprint) {
        // Running: each arm swings from the shoulder with the elbow bent, the hand coming up in front
        // and the elbow going back (a hand slid back and forth threw the elbow out behind).
        const shX = a[P.pelX] + SHOULDER_Z * Math.sin(a[P.tPitch]);
        const shZ = a[P.pelZ] + WAIST + SHOULDER_Z * Math.cos(a[P.tPitch]);
        for (const [i, side] of [
          [P.hL, -1],
          [P.hR, 1],
        ] as const) {
          const th = 0.55 * side * s; // the upper arm, forward of straight down
          const ph = 1.3 * th + 0.6; // the forearm, up from level: bent well up, so the hands stay near the chest
          a[i] += (shX + UPPER * Math.sin(th) + FORE * Math.cos(ph) - a[i]) * swing;
          a[i + 2] += (shZ - UPPER * Math.cos(th) + FORE * Math.sin(ph) - a[i + 2]) * swing;
        }
      } else {
        // Walking: the hanging arms swing a little, opposite the legs.
        const arm = 5 * swing;
        a[P.hL] -= arm * s;
        a[P.hR] += arm * s;
        a[P.hL + 2] += 0.24 * arm * Math.max(0, -s);
        a[P.hR + 2] += 0.24 * arm * Math.max(0, s);
      }
      // A held gun bobs and rocks with the step.
      a[P.hR + 2] += 0.6 * g * c * (1 - a[P.swingArms]);
      if (this.gun) a[P.iRoll] += 0.06 * g * s;
    }

    // Recoil, flinching, a swing, a throw.
    this.kickT *= Math.exp(-dt * 22);
    this.flinch *= Math.exp(-dt * 7);
    const kk = this.kickT;
    a[P.hR] -= 2.4 * kk;
    a[P.hR + 2] += 0.8 * kk;
    a[P.iPitch] += 0.3 * kk;
    if (this.gun) a[P.iRoll] -= 0.16 * kk;
    a[P.tPitch] -= 0.05 * kk;
    const fl = this.flinch;
    a[P.tPitch] -= 0.18 * fl;
    a[P.hPitch] += 0.25 * fl;
    a[P.pelX] -= 1.2 * fl;
    if (this.swingT >= 0) {
      this.swingT += dt / 0.26;
      const t = this.swingT;
      if (t >= 1) this.swingT = -1;
      else {
        const w = t < 0.1 ? t / 0.1 : t > 0.8 ? (1 - t) / 0.2 : 1;
        if (this.swingKind === 'stab') {
          const push = 8 * Math.sin(Math.PI * t);
          a[P.hR] += push;
          a[P.hL] += push;
        } else {
          const e = 1 - (1 - t) ** 3;
          const th = 1.15 - 2.2 * e;
          a[P.hR] += (2 + 15 * Math.cos(th) - a[P.hR]) * w;
          a[P.hR + 1] += (1.5 + 14 * Math.sin(th) - a[P.hR + 1]) * w;
          a[P.hR + 2] += (39 - 3 * t - a[P.hR + 2]) * w;
          a[P.iYaw] += (th * 0.8 - a[P.iYaw]) * w;
          a[P.tYaw] += 0.4 * (th / 1.15) * w;
        }
      }
    }
    let itemShown = this.itemKind !== 'none';
    if (this.throwT >= 0) {
      // Wind up behind the shoulder, then the arm comes over and forward (the gun put away meanwhile).
      this.throwT += dt / 0.55;
      const t = this.throwT;
      if (t >= 1) this.throwT = -1;
      else {
        const back = [-6, 12, 50];
        const out = [17, 5, 46];
        const u = t < 0.45 ? 0 : smooth((t - 0.45) / 0.25);
        const w = t < 0.45 ? smooth(t / 0.45) : t > 0.7 ? 1 - smooth((t - 0.7) / 0.3) : 1;
        const yaw = t < 0.45 ? 0.4 * w : 0.4 - 0.8 * u;
        for (let j = 0; j < 3; j++) a[P.hR + j] += (back[j] + (out[j] - back[j]) * u - a[P.hR + j]) * w;
        a[P.tYaw] += yaw * w;
        a[P.sup] *= 1 - w;
        itemShown = false;
      }
    }
    if (act.reload) this.reloading = act.reload;
    else this.reloading.t = 1; // over (or cut short): the hand goes back to the gun

    this.solve(a, act, itemShown);
    this.dropEmpty(dt, f);
  }

  /** An empty magazine let go of falls to the floor and lies there a while. */
  private dropEmpty(dt: number, f: Follow): void {
    // (A cylinder stays on its gun: only the rounds come out.)
    const now = this.gun && this.item.visible && this.reloading.kind !== 'rounds' ? reloadPose(this.reloading).mag : 'gun';
    const e = this.emptyMag;
    if (this.magWas === 'hand' && now === 'none') {
      e.geometry = this.magazine.geometry;
      const at = v[0].copy(this.magazine.position).applyMatrix4(this.body.matrix);
      const c = Math.cos(-f.rotation);
      const s = Math.sin(-f.rotation);
      e.position.set(f.x + at.x * c - at.y * s, -f.y + at.x * s + at.y * c, at.z);
      e.rotation.set(0, 0, -f.rotation);
      this.emptyFor = 8;
      this.emptyFall = 0;
    }
    this.magWas = now;
    this.emptyFor -= dt;
    e.visible = this.emptyFor > 0;
    if (!e.visible) return;
    if (e.position.z > 1.2) {
      this.emptyFall += 420 * dt;
      e.position.z = Math.max(1.2, e.position.z - this.emptyFall * dt);
      e.rotation.x += 9 * dt;
      if (e.position.z <= 1.2) e.rotation.x = Math.PI / 2; // flat on its side
    }
  }

  private solve(a: Float32Array, act: Act, itemShown: boolean): void {
    const [pel, waist, neck, shL, shR, hipL, hipR, grip, sup, hL, hR, jt, end, pole, tmp, foot] = v;
    pel.copy(G(a[P.pelX], a[P.pelY], a[P.pelZ]));
    quat(qp, a[P.pelYaw], 0, a[P.pelRoll]);
    this.pelvis.position.copy(pel);
    this.pelvis.quaternion.copy(qp);
    waist.set(0, 0, WAIST).applyQuaternion(qp).add(pel);
    qt.copy(qp).multiply(quat(_q, a[P.tYaw], a[P.tPitch], a[P.tRoll]));
    this.torso.position.copy(waist);
    this.torso.quaternion.copy(qt);
    neck.set(0, 0, NECK_Z).applyQuaternion(qt).add(waist);
    qh.copy(qt).multiply(quat(_q, a[P.hYaw], a[P.hPitch], 0));
    this.head.position.copy(neck);
    this.head.quaternion.copy(qh);
    shL.copy(G(0, -SHOULDER_Y, SHOULDER_Z)).applyQuaternion(qt).add(waist);
    shR.copy(G(0, SHOULDER_Y, SHOULDER_Z)).applyQuaternion(qt).add(waist);
    hipL.copy(G(0, -HIP_Y, 0)).applyQuaternion(qp).add(pel);
    hipR.copy(G(0, HIP_Y, 0)).applyQuaternion(qp).add(pel);

    // The thing in hand, at the right hand; the left hand on it (or reloading it).
    grip.copy(G(a[P.hR], a[P.hR + 1], a[P.hR + 2]));
    const relo = a[P.relo];
    const re = relo > 0.001 ? reloadPose(this.reloading) : null;
    // Leaned over the other way for a reload, so the magazine (and the work) shows from above.
    quat(qi, a[P.iYaw], -(a[P.iPitch] + (re ? 0.16 * re.jolt * relo : 0)), a[P.iRoll] + CONFIG.look.held.reloadLean * relo);
    if (re) grip.add(tmp.copy(G(-1.6, 0.6, 1)).multiplyScalar(re.jolt * relo));
    this.item.position.copy(grip);
    this.item.quaternion.copy(qi);
    this.item.visible = itemShown;
    hR.copy(grip);
    hL.copy(G(a[P.hL], a[P.hL + 1], a[P.hL + 2]));
    const gun = this.item.visible ? this.gun : null;
    this.magazine.visible = !!gun;
    if (gun) {
      /** A place on the gun, in the body's frame. */
      const on = (p: V3 | THREE.Vector3, to: THREE.Vector3): THREE.Vector3 => (p instanceof THREE.Vector3 ? to.copy(p) : to.set(...p)).applyQuaternion(qi).add(grip);
      on(gun.points.support, sup);
      withinReach(sup, shL, tmp.copy(X).applyQuaternion(qi));
      hL.lerp(sup, clamp(a[P.sup], 0, 1));
      this.magazine.quaternion.copy(qi);
      on(gun.magAt, this.magazine.position);
      if (re) {
        /** A place the free hand goes. */
        const place = (p: HandAt, to: THREE.Vector3): THREE.Vector3 => {
          switch (p) {
            case 'pouch':
              return to.copy(G(5.5, -10, 0.5)).applyQuaternion(qt).add(waist);
            case 'away':
              return to.copy(G(9, -15, 24));
            case 'grip':
              return to.copy(sup);
            case 'magOut':
              return on(_p.copy(gun.magAt).add(gun.magOut), to);
            case 'mag':
              return on(gun.magAt, to);
            default:
              return on(gun.points[p], to);
          }
        };
        const from = place(re.from, jt);
        hL.lerp(place(re.to, end).lerp(from, 1 - re.u), relo);
        if (this.reloading.kind === 'rounds') on(_p.copy(gun.magAt).addScaledVector(gun.magOut, re.open * relo), this.magazine.position);
        else {
          this.magazine.visible = re.mag !== 'none';
          if (re.mag === 'hand') this.magazine.position.copy(hL);
          // A clamped pair is turned round in the hand to bring up the full one.
          this.magazine.quaternion.multiply(_q.setFromAxisAngle(Z, 2 * Math.PI * re.flip));
        }
      }
    }
    const onHead = a[P.onHead];
    if (onHead > 0.001) {
      hL.lerp(tmp.copy(G(1, -3.8, 9.5)).applyQuaternion(qh).add(neck), onHead);
      hR.lerp(tmp.copy(G(1, 3.8, 9.5)).applyQuaternion(qh).add(neck), onHead);
    }

    // Arms and legs reach for their targets.
    pole.copy(G(a[P.eL], a[P.eL + 1], a[P.eL + 2])).applyQuaternion(qt);
    ik(shL, hL, UPPER, FORE, pole, jt, end);
    bone(this.upper[0], shL, jt);
    bone(this.fore[0], jt, end);
    const handL = tmp.copy(end);
    pole.copy(G(a[P.eR], a[P.eR + 1], a[P.eR + 2])).applyQuaternion(qt);
    ik(shR, hR, UPPER, FORE, pole, jt, end);
    bone(this.upper[1], shR, jt);
    bone(this.fore[1], jt, end);
    this.rope.visible = act.pose === 'tied';
    if (this.rope.visible) {
      this.rope.position.copy(handL).add(end).multiplyScalar(0.5);
      _d.subVectors(end, handL);
      if (_d.lengthSq() > 1e-6) this.rope.quaternion.setFromUnitVectors(Y, _d.normalize());
    }
    for (const [i, hip, fi, ki, toe, splay] of [
      [0, hipL, P.fL, P.kL, P.toeL, -0.12],
      [1, hipR, P.fR, P.kR, P.toeR, 0.12],
    ] as const) {
      pole.copy(G(a[ki], a[ki + 1], a[ki + 2])).applyQuaternion(qp);
      foot.set(a[fi], -a[fi + 1], a[fi + 2]);
      ik(hip, foot, THIGH, SHIN, pole, jt, end);
      bone(this.thigh[i], hip, jt);
      bone(this.shin[i], jt, end);
      this.foot[i].position.copy(end);
      quat(this.foot[i].quaternion, a[P.pelYaw] * 0.5 + splay, a[toe], 0);
    }
    if (this.shieldUp.visible) this.shieldUp.quaternion.copy(qp);
  }
}

// ---------------------------------------------------------------- dogs

const DOG_HIPS: [number, number][] = [
  [7, -3.3],
  [7, 3.3],
  [-9, -3.3],
  [-9, 3.3],
];
const DOG_LEG_IDS = ['legFL', 'legFR', 'legBL', 'legBR'] as const;
const DOG_UPPER = 6.4;
const DOG_LOWER = 6.2;
const DOG_HIP_Z = 12;

/** A working guard dog, lean and alert (not a plush toy): a deep chest and tucked waist, a black
 * saddle and mask, ears standing up in points, a long muzzle, thin legs. */
function dogParts() {
  const D = DOG_LOOK;
  return {
    body: geom('dog:body', (p) => DOG.bit(p.x > 1 ? 'chest' : 'stomach'), 0, (m) => {
      m.ball(-2.5, 0, 14.4, 9.6, 4.3, 4.2, D.coat); // the ribs and back
      m.ball(3.4, 0, 13.8, 5, 4.6, 5.4, D.coat); // the deep chest
      m.ball(-8.6, 0, 14.6, 4.2, 4, 3.6, D.coat); // the haunches
      m.part();
      m.ball(-3, 0, 16.4, 8.2, 3.3, 2.6, D.saddle);
      m.part();
      m.cyl(6.6, 0, 15.6, 2.9, 1.6, D.collar, { sx: 0.9, seg: 20 });
    }),
    head: geom('dog:head', (p) => DOG.bit(p.x > 13 ? 'snout' : 'head'), 20, (m) => {
      m.limb([5, 0, 15.6], [9.4, 0, 19.2], 2.7, D.coat, 2.1); // the neck, with the head (it droops with it)
      m.ball(10.8, 0, 20, 3.4, 3, 3, D.coat);
      for (const sy of [-1, 1]) {
        m.cyl(9.8, 2.1 * sy, 21.6, 1.35, 3.6, D.saddle, { r2: 0.15, sy: 0.55, seg: 12 }); // ears, pricked
        m.ball(13.1, 1.75 * sy, 20.6, 0.45, 0.45, 0.4, 0.06); // eyes
      }
      m.part();
      m.limb([13, 0, 19.3], [17.8, 0, 18.3], 1.95, D.saddle, 1.2); // a long muzzle in a black mask
      m.part();
      m.ball(18.5, 0, 18.5, 0.8, 0.85, 0.75, D.nose);
    }),
    tail: geom('dog:tail', DOG.bit('tail'), 30, (m) => {
      m.limb([0, 0, 0], [8, 0, 1], 1.1, D.coat, 0.5);
    }),
    upper: (i: number) =>
      geom(`dog:upper${i}`, DOG.bit(DOG_LEG_IDS[i]), 40 + i * 4, (m) => {
        m.limb([0, 0, 0], [DOG_UPPER, 0, 0], i < 2 ? 1.75 : 2.1, D.coat, 1.35);
      }),
    lower: (i: number) =>
      geom(`dog:lower${i}`, DOG.bit(DOG_LEG_IDS[i]), 42 + i * 4, (m) => {
        m.limb([0, 0, 0], [DOG_LOWER - 1, 0, 0], 1.3, D.coat, 1.05);
        m.part();
        m.ball(DOG_LOWER, 0, 0, 1.5, 1.2, 0.9, D.saddle);
      }),
  };
}

/** A guard dog: a trot with the legs in diagonal pairs, a wagging tail, on its side when down. */
export class DogFigure extends Figure {
  private readonly trunk: THREE.Mesh;
  private readonly head: THREE.Mesh;
  private readonly tail: THREE.Mesh;
  private readonly upper: THREE.Mesh[];
  private readonly lower: THREE.Mesh[];
  private phase = 0;
  private gait = 0;

  constructor(stage: Stage3D) {
    super(stage, DOG);
    const p = dogParts();
    this.trunk = this.mesh(p.body);
    this.head = this.mesh(p.head);
    this.tail = this.mesh(p.tail);
    this.upper = [0, 1, 2, 3].map((i) => this.mesh(p.upper(i)));
    this.lower = [0, 1, 2, 3].map((i) => this.mesh(p.lower(i)));
    this.show();
  }

  update(dt: number, f: Follow, act: Act): void {
    if (!this.follow(dt, f)) return;
    this.wound(act.hurt);
    const lying = act.pose === 'dead' || act.pose === 'down';
    this.tumbleTo(lying ? [0, Math.PI / 2, 5.5, 0, -8] : [0, 0, 0, 0, 0], dt);
    const want = lying ? 0 : clamp((this.speed - 10) / 60, 0, 1);
    this.gait += (want - this.gait) * (1 - Math.exp(-dt * 9));
    // Strides a second, about one and a half trotting to three at a run (not one every 36 px).
    if (!lying && this.speed > 1) this.phase += clamp(1.2 + this.speed * 0.008, 1.4, 3.2) * 2 * Math.PI * dt;
    const g = this.gait;
    const s = Math.sin(this.phase);
    const bob = lying ? 0 : 0.8 * g * Math.abs(Math.cos(this.phase));
    this.trunk.position.set(0, 0, bob);
    this.head.position.set(0, 0, bob * 1.2 + (lying ? -3 : 0));
    const wag = lying ? 0 : Math.sin(this.time * (8 + 8 * g)) * (0.35 + 0.25 * g);
    this.tail.position.copy(G(-12, 0, 15 + bob));
    quat(this.tail.quaternion, wag, lying ? 0.6 : -0.3, 0);
    const [hip, foot, jt, end, pole] = v;
    for (let i = 0; i < 4; i++) {
      const [x, y] = DOG_HIPS[i];
      const diag = i === 0 || i === 3 ? 1 : -1;
      const sw = 4.6 * g * s * diag;
      const up = 2 * g * Math.max(0, Math.cos(this.phase) * diag);
      hip.copy(G(x, y, DOG_HIP_Z + bob));
      if (lying) foot.copy(G(x + (i < 2 ? 4 : -4), y * 1.8, 2));
      else foot.copy(G(x + sw * this.move.x, y * 1.3 + sw * this.move.y, 1.2 + up));
      pole.copy(G(i < 2 ? -1 : 1, 0, 0));
      ik(hip, foot, DOG_UPPER, DOG_LOWER, pole, jt, end);
      bone(this.upper[i], hip, jt);
      bone(this.lower[i], jt, end);
    }
  }
}

export type AnyFigure = HumanFigure | DogFigure;
