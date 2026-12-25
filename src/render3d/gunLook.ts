// The colours of a gun from its cosmetics: what its metal, its furniture and whatever is wrapped round
// it look like. The workbench hands them to its material (gunMaterials.ts), the gun in somebody's
// hands has them baked in (heldGun.ts). Rendering only.
import { WRAP } from '../art3d/gun/pen';
import { FINISH_LOOKS, FURNITURE_LOOKS, PLAIN_PLATE, TAPE } from '../data/gunLooks';
import { cosmeticIn } from '../logic/kit';
import type { Build } from '../logic/weapons';
import type { GunLook } from './gunMaterials';

const last = (id: string) => id.split('_').pop()!;

export function lookOf(b: Build): { look: GunLook; worn: boolean } {
  const f = FINISH_LOOKS[last(cosmeticIn(b, 'finish').id)] ?? FINISH_LOOKS.black;
  const u = FURNITURE_LOOKS[last(cosmeticIn(b, 'furniture').id)] ?? FURNITURE_LOOKS.polymer;
  const w = cosmeticIn(b, 'wraps');
  const kind = last(w.id);
  const wrap = kind === 'tape' ? TAPE : kind === 'none' ? PLAIN_PLATE : (w.color ?? 0xcc3333);
  return {
    look: {
      finish: f.color,
      finishLow: f.low ?? f.color,
      camo: { kind: f.camo ? (f.camo.squares ? 2 : 1) : 0, a: f.camo?.a ?? 0, b: f.camo?.b ?? 0 },
      shine: f.shine ?? 0,
      furniture: u.color,
      grain: u.grain,
      wrap,
      wrapZone: kind === 'handguard' ? WRAP.handguard : kind === 'tape' ? WRAP.grip : WRAP.none,
    },
    worn: cosmeticIn(b, 'wear').id === 'c_wear_worn',
  };
}
