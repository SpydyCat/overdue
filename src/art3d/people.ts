// A person's head as a cel-shaded model (toon.ts): the skull, a square jaw, a brow over the eyes,
// the nose and ears, the hair, and the hat if still on. Seen from straight above in the game, so
// the skull and hair (or hat) are what read; the face shows in the model viewer. Proportions are a
// grown man's, not a toy's: a head about a seventh of the body, longer front to back than across.
// The players' eyes glow in their colour (data/looks.ts). The live 3D figures (render3d/figure.ts)
// put it on their neck. Rendering only.
import type { Look } from '../data/looks';
import { shade } from './tone';
import type { Model, Tone } from './toon';

type P3 = [number, number, number];

/** The eyes, from the head's centre (game axes: x where they look, y to their right, z up). */
export const EYE: P3 = [3.95, 1.55, 0.15];

/** A head centred at `c`, facing +x, upright, the hat on or off (the live 3D rig, render3d/figure.ts). */
export function buildHead(m: Model, look: Look, c: P3, hat: boolean): void {
  const [cx, cy, cz] = c;
  const skin: Tone = look.skin;
  const hairT: Tone = look.hair;
  m.part();
  // The skull, then the face: a jaw squarer than the skull, a brow that shades the eyes.
  m.ball(cx - 0.2, cy, cz + 0.4, 4.4, 3.9, 4.5, skin);
  m.box(cx + 1.3, cy, cz - 3.7, 5.2, 5.6, 4.4, skin, { r: 1.7, top: [1, 1.2], lean: 0.3 });
  m.ball(cx + 3.4, cy, cz + 1.3, 1.2, 3.3, 0.95, skin);
  m.limb([cx + 4.0, cy, cz - 0.2], [cx + 4.35, cy, cz - 1.6], 0.6, skin, 0.85);
  for (const s of [-1, 1]) m.ball(cx + 0.2, cy + 3.95 * s, cz - 0.2, 0.9, 0.55, 1.35, skin);
  // Eyes under the brow and a flat mouth: dark, or lit from inside in the player's colour.
  const eye: Tone = look.eyes !== undefined ? { color: look.eyes, glow: true } : 0.08;
  for (const s of [-1, 1]) m.ball(cx + EYE[0], cy + EYE[1] * s, cz + EYE[2], 0.45, 0.85, 0.4, eye);
  m.box(cx + 4.0, cy, cz - 2.15, 0.5, 2.1, 0.3, shade(skin, -0.3));

  if (look.beard !== undefined) {
    // A full beard: from ear to ear, over the chin and down onto the chest.
    m.part();
    m.ball(cx + 2.2, cy, cz - 3.6, 3.1, 3.7, 2.6, look.beard);
    m.ball(cx + 4.0, cy, cz - 5.0, 2.7, 2.7, 2.6, look.beard);
    m.part();
    for (const s of [-1, 1]) m.ball(cx + 4.5, cy + 1.15 * s, cz - 1.75, 0.9, 1.35, 0.6, look.beard, 0.25 * s);
  }

  const hatOn = hat ? look.head : undefined;
  const hatT: Tone = look.headTone ?? 0.3;
  if (!hatOn || hatOn === 'cap' || hatOn === 'boonie' || hatOn === 'beanie' || hatOn === 'santa') {
    // Hair over the crown and back, sitting a little back so the forehead shows.
    m.part();
    switch (look.hairStyle) {
      case 'bald':
        break;
      case 'buzz':
        m.ball(cx - 0.45, cy, cz + 0.7, 4.45, 4.02, 4.45, hairT);
        break;
      case 'long':
        m.ball(cx - 0.6, cy, cz + 0.9, 4.6, 4.15, 4.55, hairT);
        m.ball(cx - 4.9, cy, cz - 1.6, 2.2, 2.0, 2.6, hairT);
        break;
      case 'messy':
        m.ball(cx - 0.6, cy, cz + 0.9, 4.55, 4.12, 4.5, hairT);
        for (const [a, b] of [[1.2, -2.2], [-1.6, 2.4], [-2.6, -0.9], [0.3, 1.2]]) m.ball(cx + a - 0.4, cy + b, cz + 4.2, 1.4, 1.3, 1.2, hairT);
        break;
      case 'slick':
        // Combed back, with a parting: two halves meet in a seam.
        for (const s of [-1, 1]) {
          m.part();
          m.ball(cx - 0.7, cy + 1.05 * s, cz + 0.9, 4.45, 3.05, 4.45, hairT);
        }
        break;
      default:
        m.ball(cx - 0.6, cy, cz + 0.9, 4.55, 4.1, 4.5, hairT);
    }
  }
  if (!hatOn) return;
  m.part();
  switch (hatOn) {
    case 'cap':
      m.ball(cx - 0.3, cy, cz + 1.5, 4.65, 4.2, 4.0, hatT);
      m.part();
      m.box(cx + 4.4, cy, cz + 1.7, 3.4, 6.0, 0.6, hatT, { r: 0.28 });
      break;
    case 'beanie':
      m.ball(cx - 0.3, cy, cz + 1.7, 4.65, 4.2, 4.2, hatT);
      m.part();
      m.cyl(cx - 0.3, cy, cz + 0.2, 4.55, 1.7, hatT, { sy: 0.93, seg: 28 });
      break;
    case 'santa': {
      // Fur round the brow, the crown leaning back and the tail folded over one shoulder.
      const fur: Tone = look.brim ?? 0.92;
      m.ball(cx - 0.8, cy, cz + 2.6, 4.3, 3.9, 4.2, hatT);
      m.limb([cx - 2.6, cy + 0.6, cz + 5.0], [cx - 6.6, cy + 2.6, cz + 2.4], 2.5, hatT, 1.7);
      m.part();
      m.limb([cx - 6.6, cy + 2.6, cz + 2.4], [cx - 8.2, cy + 4.9, cz - 0.6], 1.7, hatT, 1.1);
      m.part();
      m.cyl(cx - 0.3, cy, cz + 0.6, 4.9, 1.9, fur, { sy: 0.93, seg: 28 });
      m.part();
      m.ball(cx - 8.5, cy + 5.4, cz - 1.2, 1.7, 1.7, 1.7, fur);
      break;
    }
    case 'boonie':
      m.cyl(cx - 0.3, cy, cz + 2.2, 6.4, 0.6, hatT, { sy: 0.94, seg: 28 });
      m.part();
      m.ball(cx - 0.3, cy, cz + 3.0, 4.2, 3.9, 3.4, hatT);
      break;
    case 'helmet':
    case 'fullHelmet':
    case 'riot': {
      m.ball(cx - 0.3, cy, cz + 1.2, 5.0, 4.6, 4.7, hatT);
      m.part();
      m.cyl(cx - 0.25, cy, cz - 0.6, 5.1, 1, hatT, { sy: 0.92, seg: 28 });
      if (hatOn !== 'helmet') {
        // A visor over the face.
        m.part();
        m.prism([[cx + 3.0, cy - 4.1], [cx + 5.0, cy - 2.6], [cx + 5.5, cy], [cx + 5.0, cy + 2.6], [cx + 3.0, cy + 4.1]], cz - 2.6, 4.4, hatOn === 'riot' ? 0.62 : 0.16);
      }
      break;
    }
  }
}

