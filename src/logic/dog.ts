// Guard dogs: where a bite lands and what it does. The chasing and biting is in logic/ai.ts
// (EnemyTypeData.melee). No Phaser here.
import type { ZoneKind } from '../config';
import { armorHit } from './armor';
import type { ZoneDef } from './body';
import type { Character } from './character';
import type { Rng } from './rng';
import { applyHit, type WoundConfig } from './wounds';

export interface BiteConfig {
  biteZones: Partial<Record<ZoneKind, number>>;
  biteVelocity: number;
  biteSeverity: number;
  biteBleed: number;
}

export interface BiteResult {
  zone: ZoneDef;
  blocked: boolean; // armor there stopped the teeth
  lethal: boolean;
  dropWeapon: boolean;
}

/** Bite `c` (a body made of `zones`): pick a zone by the bite weights, then armor, then the wound. */
export function bite(c: Character, zones: readonly ZoneDef[], cfg: BiteConfig, wounds: WoundConfig, rng: Rng): BiteResult | null {
  const options = zones.filter((z) => (cfg.biteZones[z.kind] ?? 0) > 0);
  if (!options.length) return null;
  const zone = rng.weighted(options, (z) => cfg.biteZones[z.kind] ?? 0);
  const piece = c.armor[zone.kind === 'stomach' ? 'chest' : zone.kind];
  if (armorHit(piece, cfg.biteVelocity).velocity <= 0) return { zone, blocked: true, lethal: false, dropWeapon: false };
  const out = applyHit(c.wounds, zone.kind, zone.id, { severity: cfg.biteSeverity, bleed: cfg.biteBleed, lessLethal: false }, wounds, rng, c.stomachHits, c.chestWound);
  if (out.lethal) {
    c.alive = false;
    c.deathCause = zone.kind === 'stomach' ? `Mauled by a dog (gut, ${c.wounds.stomach} of ${c.stomachHits ?? wounds.stomach.lethalHits})` : 'Mauled by a dog (throat)';
  }
  const dropWeapon = out.dropWeapon && c.armed; // only a gun in his hands (the scene puts it on the floor)
  if (dropWeapon) c.armed = false;
  return { zone, blocked: false, lethal: out.lethal, dropWeapon };
}
