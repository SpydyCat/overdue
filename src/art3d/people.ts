// A person's head as a cel-shaded model (toon.ts), seen from straight above: the top of the head,
// the hair, the ears and nose, and the hat if still on. The live 3D figures (render3d/figure.ts)
// put it on their neck. Rendering only.
import type { Look } from '../data/looks';
import type { Model, Tone } from './toon';

type P3 = [number, number, number];

/** Where the head is and which way it looks; whether the hat is still on. */
interface Rig {
  head: { c: P3; crown: P3; face: P3 };
  hat: boolean;
}

const add3 = (a: P3, b: P3, k = 1): P3 => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const norm3 = (a: P3): P3 => {
  const l = Math.hypot(a[0], a[1], a[2]) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
};
const cross3 = (a: P3, b: P3): P3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

/** A head centred at `c`, facing +x, upright, the hat on or off (the live 3D rig, render3d/figure.ts). */
export function buildHead(m: Model, look: Look, c: P3, hat: boolean): void {
  head(m, look, { head: { c, crown: [0, 0, 1], face: [1, 0, 0] }, hat });
}

/** A head: skin, hair over the crown and back, nose and ears, and the hat if still on. */
function head(m: Model, look: Look, r: Rig): void {
  const { c, crown, face } = r.head;
  const u = norm3(crown);
  const f = norm3(face);
  const side = norm3(cross3(u, f));
  const skin: Tone = look.skin;
  const hairT: Tone = look.hair;
  m.part();
  m.ball(c[0], c[1], c[2], 4.5, 4.5, 4.5, skin);
  const nose = add3(add3(c, f, 4.3), u, -0.7);
  m.ball(nose[0], nose[1], nose[2], 1, 1, 1, skin);
  for (const s of [-1, 1]) {
    const ear = add3(add3(c, side, 4.3 * s), f, -0.3);
    m.ball(ear[0], ear[1], ear[2], 1.1, 1.1, 1.1, skin);
  }
  const hat = r.hat ? look.head : undefined;
  const hatT: Tone = look.headTone ?? 0.3;
  if (!hat || hat === 'cap' || hat === 'boonie' || hat === 'beanie') {
    m.part();
    const hc = add3(add3(c, u, 0.8), f, -0.9);
    switch (look.hairStyle) {
      case 'bald':
        break;
      case 'buzz':
        m.ball(hc[0], hc[1], hc[2], 4.4, 4.5, 4.3, hairT);
        break;
      case 'long': {
        m.ball(hc[0], hc[1], hc[2], 4.7, 4.8, 4.4, hairT);
        const tail = add3(add3(c, f, -5.8), u, -1.5);
        m.ball(tail[0], tail[1], tail[2], 2.6, 2.2, 2.4, hairT);
        break;
      }
      case 'messy':
        m.ball(hc[0], hc[1], hc[2], 4.6, 4.7, 4.4, hairT);
        for (const [a, b] of [[1.5, -2.5], [-1.5, 2.8], [-2.8, -1], [0.5, 1.5]]) {
          const tuft = add3(add3(add3(c, u, 3.6), f, a), side, b);
          m.ball(tuft[0], tuft[1], tuft[2], 1.5, 1.5, 1.4, hairT);
        }
        break;
      case 'slick': {
        // Combed back, with a parting: two halves meet in a seam.
        for (const s of [-1, 1]) {
          m.part();
          const half = add3(hc, side, 1.25 * s);
          m.ball(half[0], half[1], half[2], 4.3, 3.4, 4.3, hairT);
        }
        break;
      }
      default:
        m.ball(hc[0], hc[1], hc[2], 4.55, 4.65, 4.35, hairT);
    }
  }
  if (!hat) return;
  m.part();
  switch (hat) {
    case 'cap': {
      const top = add3(add3(c, u, 1.3), f, -0.4);
      m.ball(top[0], top[1], top[2], 4.6, 4.7, 4, hatT);
      m.part();
      const brim = add3(add3(c, f, 4.6), u, 2);
      m.box(brim[0], brim[1], brim[2], 3.6, 6.4, 0.8, hatT, { r: 0.35 });
      break;
    }
    case 'beanie': {
      const top = add3(c, u, 1.6);
      m.ball(top[0], top[1], top[2], 4.8, 4.8, 4.2, hatT);
      break;
    }
    case 'boonie': {
      const z = c[2] + 2.2;
      m.cyl(c[0] - 0.2, c[1], z, 6.4, 0.7, hatT, { seg: 28 });
      m.part();
      m.ball(c[0] - 0.2, c[1], z + 1.2, 4.2, 4.2, 3.6, hatT);
      break;
    }
    case 'helmet':
    case 'fullHelmet':
    case 'riot': {
      const top = add3(c, u, 1);
      m.ball(top[0], top[1], top[2], 5.1, 5.1, 4.7, hatT);
      m.part();
      m.cyl(c[0] + 0.1, c[1], c[2] - 0.6, 5.25, 1, hatT, { seg: 28 });
      if (hat !== 'helmet') {
        // A visor over the face.
        m.part();
        const vz = c[2] - 0.5;
        m.prism([[c[0] + 3.2, c[1] - 4], [c[0] + 5.6, c[1] - 2.5], [c[0] + 6, c[1]], [c[0] + 5.6, c[1] + 2.5], [c[0] + 3.2, c[1] + 4]], vz, 4.2, hat === 'riot' ? 0.62 : 0.16);
      }
      break;
    }
  }
}
