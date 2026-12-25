// A whole gun for the workbench, as the pieces it comes apart into. Rendering only.
import { PART } from '../../data/weaponParts';
import { cosmeticIn } from '../../logic/kit';
import { buildCaliber, type Build } from '../../logic/weapons';
import { actionPieces } from './action';
import { barrelPieces, chamberPieces, muzzlePieces } from './barrel';
import { gunFrame } from './frame';
import { gripPieces, magazinePieces, stockPieces } from './furniture';
import { opticPieces, railPieces, underPieces } from './mounts';
import type { Piece } from './piece';

export function gunPieces(b: Build): Piece[] {
  const f = gunFrame(b);
  const { parts } = b;
  const mag = PART[parts.magazine].mag!;
  return [
    ...actionPieces(parts.action, f),
    ...chamberPieces(parts.chambering, buildCaliber(b).id, b.ammo, f),
    ...barrelPieces(parts.barrel, f),
    ...stockPieces(parts.stock, f),
    ...gripPieces(parts.grip, f),
    ...magazinePieces(parts.magazine, mag.capacity, mag.sides ?? 1, f, cosmeticIn(b, 'wraps').id === 'c_wraps_pulltab'),
    ...muzzlePieces(parts.muzzle, PART[parts.muzzle].muzzleIn ?? 0, f),
    ...opticPieces(parts.optic, f),
    ...underPieces(parts.underbarrel, f),
    ...railPieces(parts.rail, f),
  ];
}
