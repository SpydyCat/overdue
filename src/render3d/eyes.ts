// The players' eyes: neon light leaking out of them, the one bright thing on a player, so each can
// find themselves and tell their partners apart at a glance (the colour is theirs, data/looks.ts).
// A glint on each eye, a faint glow off the face, and a wisp of light from each eye that streams
// back past the temples and trails a little behind them as they move. Drawn over the 3D view with
// additive light, above the room lighting, so it shows in a dark room; dim and flickering while they
// bleed out, out when they die. Rendering only.
import Phaser from 'phaser';
import * as THREE from 'three';
import type { Stage3D } from './stage';
import { hideFromCameras } from '../ui/resolution';

const KEY = 'eye-glow';

/** How the light leaks: sizes in game px, times in seconds, speeds in px a second. */
const GLOW = {
  life: 0.3, // how long a wisp's light lasts
  back: 15, // it drifts back from the eye...
  out: 8, // ...and out to the side...
  up: 5, // ...and rises (seen from the side)
  follow: 0.8, // share of the head's own movement the wisp keeps up with (the rest trails behind)
  spacing: 0.7, // px between the specks of a wisp
  perEye: 40, // specks at most per eye
  wisp: [2.2, 0.6], // a speck's size, new and old
  wispAlpha: 0.55,
  glint: 2.1, // the bright point on each eye
  glintAlpha: 0.9,
  halo: 10, // the coloured haze off the face (a tint, not added light, so it keeps its colour on pale skin)
  haloAlpha: 0.32,
} as const;

/** A soft white dot (tinted when drawn), made once per game. */
function texture(scene: Phaser.Scene): string {
  if (scene.textures.exists(KEY)) return KEY;
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d')!;
  const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.22, 'rgba(255,255,255,0.65)');
  grad.addColorStop(0.55, 'rgba(255,255,255,0.18)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 64, 64);
  scene.textures.addCanvas(KEY, c);
  return KEY;
}

interface Speck {
  p: THREE.Vector3;
  v: THREE.Vector3;
  age: number;
}

/** Where the eyes are this frame (three's axes), and which way the head faces and its right. */
export interface EyeFrame {
  eyes: readonly [THREE.Vector3, THREE.Vector3];
  forward: THREE.Vector3;
  right: THREE.Vector3;
}

/** A dot drawn at the dot texture's visible size `px` (its soft edge reaches about twice that). */
const DOT = 32;

export class EyeGlow {
  private readonly specks: [Speck[], Speck[]] = [[], []];
  private readonly last: [THREE.Vector3 | null, THREE.Vector3 | null] = [null, null];
  private readonly pool: Phaser.GameObjects.Image[] = [];
  private readonly halo: Phaser.GameObjects.Image;
  private readonly glints: [Phaser.GameObjects.Image, Phaser.GameObjects.Image];
  private readonly at = { x: 0, y: 0 };
  private time = -1;
  /** A little unevenness in the light (not the game's random numbers: this only draws). */
  private noise = 1;
  /** 1 lit, lower dimmed (bleeding out), 0 out. */
  private level = 1;

  constructor(
    private readonly stage: Stage3D,
    color: number,
  ) {
    const scene = stage.scene;
    const key = texture(scene);
    const img = () => scene.add.image(0, 0, key).setBlendMode(Phaser.BlendModes.ADD).setTint(color).setDepth(stage.glowDepth).setVisible(false);
    this.halo = img().setBlendMode(Phaser.BlendModes.NORMAL);
    this.glints = [img(), img()];
    for (let i = 0; i < GLOW.perEye * 2; i++) this.pool.push(img());
  }

  private rand(): number {
    this.noise = (this.noise * 16807) % 2147483647;
    return this.noise / 2147483647;
  }

  private hiddenBits = 0;

  /** Keep the light out of these cameras (a split screen: views that cannot see this player). */
  hideFrom(bits: number): void {
    if (bits === this.hiddenBits) return;
    this.hiddenBits = bits;
    hideFromCameras(this.halo, bits);
    for (const g of this.glints) hideFromCameras(g, bits);
    for (const p of this.pool) hideFromCameras(p, bits);
  }

  /** Clear it (hidden, put somewhere new): no wisp is left behind. */
  hide(): void {
    this.halo.setVisible(false);
    for (const g of this.glints) g.setVisible(false);
    for (const p of this.pool) p.setVisible(false);
    this.specks[0].length = this.specks[1].length = 0;
    this.last[0] = this.last[1] = null;
  }

  /**
   * Draw it for this frame. `time` is the figure's own clock (seconds; it stops when the model
   * viewer is paused), `level` how lit the eyes are (1 well, 0 dead).
   */
  draw(f: EyeFrame, time: number, level: number): void {
    const dt = this.time < 0 ? 0 : Math.min(0.1, Math.max(0, time - this.time));
    this.time = time;
    this.level += (level - this.level) * (1 - Math.exp(-dt * (level < this.level ? 5 : 8)));
    if (level <= 0 && this.level < 0.02) {
      this.hide();
      return;
    }
    // A flicker while they bleed out.
    const lit = this.level * (level < 1 ? 0.55 + 0.45 * Math.abs(Math.sin(time * 13) * Math.sin(time * 5.3)) : 1);
    const back = f.forward.clone().setZ(0).normalize().multiplyScalar(-GLOW.back);
    const u = this.stage.unit;
    let used = 0;
    for (let e = 0; e < 2; e++) {
      const eye = f.eyes[e];
      const list = this.specks[e];
      const out = f.right.clone().multiplyScalar(e === 0 ? -GLOW.out : GLOW.out);
      const prev = this.last[e];
      // The wisp keeps up with the head, mostly: what it does not keep up with trails behind.
      if (prev) {
        const moved = eye.clone().sub(prev).multiplyScalar(GLOW.follow);
        for (const s of list) s.p.add(moved);
      }
      for (const s of list) {
        s.age += dt;
        s.p.addScaledVector(s.v, dt);
      }
      while (list.length && list[0].age > GLOW.life) list.shift();
      // New specks from where the eye was to where it is, close enough to run together.
      if (dt > 0) {
        const from = prev ?? eye;
        const n = Math.min(GLOW.perEye, Math.max(1, Math.ceil(from.distanceTo(eye) / GLOW.spacing), Math.round(dt * 120)));
        for (let i = 1; i <= n; i++) {
          const v = back.clone().add(out).setZ(GLOW.up);
          v.multiplyScalar(0.75 + 0.5 * this.rand());
          list.push({ p: from.clone().lerp(eye, i / n), v, age: (dt * (n - i)) / n });
        }
        while (list.length > GLOW.perEye) list.shift();
      }
      this.last[e] = eye.clone();
      for (const s of list) {
        const t = s.age / GLOW.life;
        const img = this.pool[used++];
        const size = GLOW.wisp[0] + (GLOW.wisp[1] - GLOW.wisp[0]) * t;
        this.stage.toScene(s.p, this.at);
        img
          .setPosition(this.at.x, this.at.y)
          .setScale((size * u) / DOT)
          .setAlpha(GLOW.wispAlpha * lit * (1 - t) ** 1.6)
          .setVisible(true);
      }
      this.stage.toScene(eye, this.at);
      this.glints[e]
        .setPosition(this.at.x, this.at.y)
        .setScale((GLOW.glint * u) / DOT)
        .setAlpha(GLOW.glintAlpha * lit)
        .setVisible(true);
    }
    for (let i = used; i < this.pool.length; i++) this.pool[i].setVisible(false);
    // The glow off the face, a little ahead of the eyes.
    const mid = f.eyes[0].clone().add(f.eyes[1]).multiplyScalar(0.5).addScaledVector(f.forward, 1.5);
    this.stage.toScene(mid, this.at);
    this.halo
      .setPosition(this.at.x, this.at.y)
      .setScale((GLOW.halo * u) / DOT)
      .setAlpha(GLOW.haloAlpha * lit)
      .setVisible(true);
  }

  destroy(): void {
    this.halo.destroy();
    for (const g of this.glints) g.destroy();
    for (const p of this.pool) p.destroy();
  }
}
