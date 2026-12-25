// The modelling tool for gun parts: machined shapes (profiles cut from the side, turned tubes, pins,
// springs) gathered into one geometry per piece, with what each surface is made of on its vertices,
// so finishes and furniture are only settings of the material (render3d/gunMaterials.ts, on the
// workbench) or colours put on afterwards (render3d/heldGun.ts, in the game). Inches: x toward the
// muzzle, y up, z out of the gun's right side. Rendering only.
import * as THREE from 'three';
import { mergeGeometries, toCreasedNormals } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/** What a surface is: a colour of its own, the gun's finish (upper or lower half), its furniture, or a wrap. */
export interface Surf {
  kind: 0 | 1 | 2 | 3;
  /** Kind 0: the colour, 0..1. Others: x how light against their colour; y 1 on the lower half (finish), or the WRAP it can take (furniture). */
  tone: readonly [number, number, number];
  gloss: number; // 0 rubber .. 1 polished
  glow?: boolean;
}

/** The gun's finish; `low` is the half a two-tone finish leaves dark. */
export const finish = (mul = 1, low = false, gloss = 0.55): Surf => ({ kind: 1, tone: [mul, low ? 1 : 0, 0], gloss });
/** What a wrap can go round (the cosmetics): the material paints that zone in the wrap's colour. */
export const WRAP = { none: 0, handguard: 1, grip: 2 } as const;
/** Grips, stocks and handguards; `wrap` is the wrap that covers it. */
export const furniture = (mul = 1, gloss = 0.2, wrap: number = WRAP.none): Surf => ({ kind: 2, tone: [mul, wrap, 0], gloss });
/** A magazine's base plate or pull loop: painted, if you had it painted. */
export const plate = (mul = 1): Surf => ({ kind: 3, tone: [mul, 0, 0], gloss: 0.3 });
export const grey = (v: number, gloss = 0.6): Surf => ({ kind: 0, tone: [v, v, v * 1.03], gloss });
export const paint = (color: number, gloss = 0.4, glow = false): Surf => ({ kind: 0, tone: [((color >> 16) & 255) / 255, ((color >> 8) & 255) / 255, (color & 255) / 255], gloss, glow });

export const STEEL = grey(0.5, 0.9);
export const BRIGHT = grey(0.74, 1);
export const DARK = grey(0.28, 0.5);
export const BLACK = grey(0.09, 0.1);
const RIB = grey(0.17, 0.1);
export const RUBBER = grey(0.21, 0);
export const GLASS = paint(0x24404c, 1);
export const BRASS = paint(0xb08d4a, 1);
export const COPPER = paint(0xa8623c, 1);
export const RED_GLOW = paint(0xff4038, 0, true);
export const GREEN_GLOW = paint(0x8dffa0, 0, true);
export const WARM_GLOW = paint(0xfff0b8, 0, true);

type P2 = readonly [number, number];
type P3 = readonly [number, number, number];

/** At game size (GunPen.small) this would be under a pixel or so, from above (in the hand) and from the side (on the floor). */
function tooSmall(g: THREE.BufferGeometry): boolean {
  g.computeBoundingBox();
  const { min, max } = g.boundingBox!;
  const long = max.x - min.x;
  const speck = (across: number, area: number) => long * across < area || Math.min(long, across) < 0.12;
  return speck(max.y - min.y, 0.45) && speck(max.z - min.z, 0.35);
}

/** The radius of a strut, handle or blade: at game size never so thin that it comes and goes along its length. */
export const strut = (r: number): number => (GunPen.small ? Math.max(r, 0.26) : r);

/** A turned profile without its small steps, for game size. */
function plainer(prof: readonly P2[]): readonly P2[] {
  const step = Math.min(0.15, 0.4 * Math.max(...prof.map(([, r]) => r)));
  const out: P2[] = [prof[0]];
  for (const p of prof.slice(1, -1)) {
    const [x, r] = out[out.length - 1];
    if (Math.abs(p[0] - x) > step || Math.abs(p[1] - r) > step) out.push(p);
  }
  out.push(prof[prof.length - 1]);
  return out;
}

export class GunPen {
  /** Set when the browser draws without the graphics card: rounds cut more coarsely. */
  static coarse = false;
  /**
   * Set while a gun is modelled for somebody's hands in the game (render3d/heldGun.ts), where all of
   * it is a few dozen pixels long: no bevels, rounds with few sides, and nothing too small to see.
   */
  static small = false;
  private readonly out: THREE.BufferGeometry[] = [];
  private partNo = 1;
  private must = false;

  /** Later shapes are a new component: a seam is drawn where it meets the one before. */
  part(): this {
    this.partNo++;
    return this;
  }

  /** The next shape is drawn at any size: small, but it is what you know the gun by (a bolt handle). */
  keep(): this {
    this.must = true;
    return this;
  }

  private seg(n: number): number {
    if (GunPen.small) return Math.max(6, Math.round(n * 0.34));
    return Math.max(5, Math.round(GunPen.coarse ? n * 0.6 : n));
  }

  /** Add a geometry; a flat-sided one is shaded smooth across edges gentler than `crease` radians. */
  add(g: THREE.BufferGeometry, surf: Surf, crease = 0): void {
    const must = this.must;
    this.must = false;
    if (GunPen.small && !must && tooSmall(g)) {
      g.dispose();
      return;
    }
    let q = g.index ? g.toNonIndexed() : g;
    if (crease && !GunPen.small) q = toCreasedNormals(q, crease);
    for (const name of Object.keys(q.attributes)) if (name !== 'position' && name !== 'normal') q.deleteAttribute(name);
    const n = q.attributes.position.count;
    const tone = new Float32Array(n * 3);
    const data = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) {
      tone.set(surf.tone, i * 3);
      data.set([surf.kind, surf.glow ? 1 : 0, surf.gloss, this.partNo], i * 4);
    }
    q.setAttribute('tone', new THREE.BufferAttribute(tone, 3));
    q.setAttribute('surf', new THREE.BufferAttribute(data, 4));
    this.out.push(q);
  }

  /** A profile seen from the side (x, y), `w` thick across the gun with its edges bevelled by `b`; `holes` cut through it. */
  side(pts: readonly P2[], w: number, surf: Surf, o: { b?: number; z?: number; holes?: readonly (readonly P2[])[]; round?: boolean } = {}): this {
    const b = GunPen.small ? 0 : Math.min(o.b ?? 0.045, w * 0.45);
    const shape = new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y)));
    for (const h of o.holes ?? []) shape.holes.push(new THREE.Path(h.map(([x, y]) => new THREE.Vector2(x, y))));
    const g = new THREE.ExtrudeGeometry(shape, { depth: w - 2 * b, bevelEnabled: b > 0, bevelSize: b, bevelThickness: b, bevelOffset: -b, bevelSegments: o.round && !GunPen.coarse ? 3 : 1, steps: 1 });
    g.translate(0, 0, (o.z ?? 0) - w / 2 + b);
    this.add(g, surf, o.round ? 0.75 : 0.5);
    return this;
  }

  /** A cross-section seen from the front (z, y), drawn out from x0 to x1. */
  bar(pts: readonly P2[], x0: number, x1: number, surf: Surf, o: { b?: number; holes?: readonly (readonly P2[])[] } = {}): this {
    const b = GunPen.small ? 0 : Math.min(o.b ?? 0.04, (x1 - x0) * 0.45);
    const shape = new THREE.Shape(pts.map(([z, y]) => new THREE.Vector2(-z, y)));
    for (const h of o.holes ?? []) shape.holes.push(new THREE.Path(h.map(([z, y]) => new THREE.Vector2(-z, y))));
    const g = new THREE.ExtrudeGeometry(shape, { depth: x1 - x0 - 2 * b, bevelEnabled: b > 0, bevelSize: b, bevelThickness: b, bevelOffset: -b, bevelSegments: 1, steps: 1 });
    g.translate(0, 0, b).rotateY(Math.PI / 2).translate(x0, 0, 0);
    this.add(g, surf, 0.5);
    return this;
  }

  /** A block with bevelled edges. */
  box(x0: number, x1: number, y0: number, y1: number, w: number, surf: Surf, o: { b?: number; z?: number } = {}): this {
    const b = Math.min(o.b ?? 0.03, (x1 - x0) * 0.4, (y1 - y0) * 0.4, w * 0.4);
    return this.side([[x0, y0], [x1, y0], [x1, y1], [x0, y1]], w, surf, { b, z: o.z });
  }

  /**
   * A turned part round a line along x: `prof` is (x, radius) from back to front, its corners sharp.
   * `n` sides (`flat` shades each side flat: an octagon), first side turned by `phase`.
   */
  tube(prof: readonly P2[], surf: Surf, o: { y?: number; z?: number; n?: number; flat?: boolean; phase?: number } = {}): this {
    if (GunPen.small) prof = plainer(prof);
    const n = o.flat ? Math.min(o.n ?? 8, GunPen.small ? 8 : 64) : this.seg(o.n ?? 22);
    const cy = o.y ?? 0;
    const cz = o.z ?? 0;
    const pos: number[] = [];
    const nor: number[] = [];
    const put = (x: number, r: number, a: number, nx: number, nr: number, na: number) => {
      pos.push(x, cy + Math.cos(a) * r, cz + Math.sin(a) * r);
      nor.push(nx, Math.cos(na) * nr, Math.sin(na) * nr);
    };
    for (let i = 0; i + 1 < prof.length; i++) {
      const [xa, ra] = prof[i];
      const [xb, rb] = prof[i + 1];
      const len = Math.hypot(xb - xa, rb - ra);
      if (len < 1e-6) continue;
      const nx = (ra - rb) / len;
      const nr = (xb - xa) / len;
      for (let k = 0; k < n; k++) {
        const a0 = (o.phase ?? 0) + (k / n) * Math.PI * 2;
        const a1 = (o.phase ?? 0) + ((k + 1) / n) * Math.PI * 2;
        const m0 = o.flat ? (a0 + a1) / 2 : a0;
        const m1 = o.flat ? m0 : a1;
        put(xa, ra, a0, nx, nr, m0);
        put(xb, rb, a0, nx, nr, m0);
        put(xb, rb, a1, nx, nr, m1);
        put(xa, ra, a0, nx, nr, m0);
        put(xb, rb, a1, nx, nr, m1);
        put(xa, ra, a1, nx, nr, m1);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    this.add(g, surf);
    return this;
  }

  /** A plain cylinder along x with closed ends. */
  rodX(x0: number, x1: number, r: number, surf: Surf, o: { y?: number; z?: number; n?: number } = {}): this {
    const c = Math.min(0.04, r * 0.3, (x1 - x0) * 0.3);
    return this.tube([[x0, 0], [x0, r - c], [x0 + c, r], [x1 - c, r], [x1, r - c], [x1, 0]], surf, o);
  }

  /** A cylinder from a to b with flat ends (a leg, a strut, a handle). */
  rod(a: P3, b: P3, r: number, surf: Surf, o: { n?: number; r2?: number } = {}): this {
    const va = new THREE.Vector3(...a);
    const vb = new THREE.Vector3(...b);
    const dir = vb.clone().sub(va);
    const g = new THREE.CylinderGeometry(o.r2 ?? r, r, dir.length(), this.seg(o.n ?? 12));
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize()));
    const mid = va.add(vb).multiplyScalar(0.5);
    g.translate(mid.x, mid.y, mid.z);
    this.add(g, surf);
    return this;
  }

  /** A screw head, pin or button on the right side (and its twin on the left): centre (x, y), sticking out to |z|. */
  pin(x: number, y: number, r: number, z: number, surf: Surf, o: { n?: number; one?: boolean } = {}): this {
    if (GunPen.small) return this;
    if (o.one) return this.rod([x, y, 0], [x, y, z], r, surf, { n: o.n ?? 12 });
    return this.rod([x, y, -z], [x, y, z], r, surf, { n: o.n ?? 12 });
  }

  ball(x: number, y: number, z: number, r: number, surf: Surf): this {
    this.add(new THREE.SphereGeometry(r, this.seg(14), this.seg(10)).translate(x, y, z), surf);
    return this;
  }

  /** A wire bent through `pts` (a trigger guard, a pull loop, a cord). */
  wire(pts: readonly P3[], r: number, surf: Surf, o: { closed?: boolean; n?: number; seg?: number } = {}): this {
    if (GunPen.small) return this;
    const curve = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)), o.closed ?? false, 'catmullrom', 0.5);
    this.add(new THREE.TubeGeometry(curve, this.seg(o.seg ?? pts.length * 5), r, this.seg(o.n ?? 7), o.closed ?? false), surf);
    return this;
  }

  /** A coil spring round a line along x. */
  spring(x0: number, x1: number, r: number, wire: number, turns: number, surf: Surf, o: { y?: number; z?: number } = {}): this {
    if (GunPen.small) return this;
    const pts: THREE.Vector3[] = [];
    const per = GunPen.coarse ? 7 : 12;
    const n = Math.round(turns * per);
    for (let i = 0; i <= n; i++) {
      const a = (i / per) * Math.PI * 2;
      pts.push(new THREE.Vector3(x0 + ((x1 - x0) * i) / n, (o.y ?? 0) + Math.cos(a) * r, (o.z ?? 0) + Math.sin(a) * r));
    }
    this.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), n, wire, 5, false), surf);
    return this;
  }

  /** Rail teeth along the top (or, `down`, the bottom) from x0 to x1 at height y. */
  teeth(x0: number, x1: number, y: number, w: number, surf: Surf, o: { down?: boolean; h?: number } = {}): this {
    const h = o.h ?? 0.17;
    const dir = o.down ? -1 : 1;
    if (GunPen.small) {
      this.box(x0, x1, Math.min(y, y + dir * h), Math.max(y, y + dir * h), w * 0.9, surf);
      // Fewer and wider gaps, painted on: ribs you can make out from above. Too fine to draw without the graphics card.
      if (!o.down && !GunPen.coarse) for (let x = x0 + 0.9; x < x1 - 0.9; x += 1.8) this.keep().add(new THREE.PlaneGeometry(0.6, w * 0.9).rotateX(-Math.PI / 2).translate(x + 0.3, y + h + 0.01, 0), RIB);
      return this;
    }
    const lo = Math.min(y, y + dir * h * 0.5);
    this.box(x0, x1, lo, lo + h * 0.5, w * 0.8, surf, { b: 0.015 });
    const pitch = 0.39;
    const n = Math.max(1, Math.floor((x1 - x0) / pitch));
    const pad = (x1 - x0 - n * pitch) / 2;
    const y0 = Math.min(y + dir * h * 0.5, y + dir * h);
    // One toothed strip, its profile cut from the side.
    for (let i = 0; i < n; i++) {
      const a = x0 + pad + i * pitch + 0.07;
      this.box(a, a + pitch - 0.14, y0, y0 + h * 0.5, w, surf, { b: 0.02 });
    }
    return this;
  }

  /** Grooves (serrations, vents, flutes) on both sides: `n` dark cuts leaning by `lean`. */
  cuts(x0: number, step: number, n: number, y0: number, y1: number, z: number, w: number, o: { lean?: number; surf?: Surf } = {}): this {
    if (GunPen.small) return this;
    const lean = o.lean ?? 0;
    for (let i = 0; i < n; i++) {
      const x = x0 + i * step;
      this.side([[x, y0], [x + w, y0], [x + w + lean, y1], [x + lean, y1]], z * 2 + 0.02, o.surf ?? BLACK, { b: 0 });
    }
    return this;
  }

  /**
   * A flat slot with round ends lying on a tube round x: x0 to x1, `w` across, `r` out from the
   * middle, facing `a` (radians: 0 up, π/2 toward the right side); the tube's middle is at height `y`.
   */
  slot(x0: number, x1: number, w: number, r: number, a: number, surf: Surf, y = 0): this {
    if (GunPen.small) return this;
    const e = Math.min(w, x1 - x0) / 2;
    const s = new THREE.Shape();
    s.moveTo(x0 + e, -e);
    s.lineTo(x1 - e, -e);
    s.absarc(x1 - e, 0, e, -Math.PI / 2, Math.PI / 2, false);
    s.lineTo(x0 + e, e);
    s.absarc(x0 + e, 0, e, Math.PI / 2, (Math.PI * 3) / 2, false);
    this.add(new THREE.ShapeGeometry(s, 5).translate(0, 0, r).rotateX(a - Math.PI / 2).translate(0, y, 0), surf);
    return this;
  }

  /** Everything drawn so far as one geometry. */
  bake(): THREE.BufferGeometry {
    if (!this.out.length) return new THREE.BufferGeometry();
    const g = this.out.length === 1 ? this.out[0] : mergeGeometries(this.out, false);
    for (const p of this.out) if (p !== g) p.dispose();
    g.computeBoundingBox();
    g.computeBoundingSphere();
    return g;
  }
}
