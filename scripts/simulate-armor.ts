// What each round does against each chest armor tier: npx tsx scripts/simulate-armor.ts
// Damage left after the armor, with K where a chest hit kills and . where the armor holds.
// Rows: every caliber and ammo variant at a short, the reference and a long barrel (shells: per pellet).
import { CONFIG } from '../src/config';
import { ARMOR_SLOWS } from '../src/data/armor';
import { AMMO_AVAILABLE, AMMO_VARIANTS, CALIBERS } from '../src/data/calibers';
import { PARTS } from '../src/data/weaponParts';
import { armorHit } from '../src/logic/armor';
import { hitDamage } from '../src/logic/combat';
import { computeStats, templateBuild, type Build } from '../src/logic/weapons';

const lethal = CONFIG.ballistics.lethalDamage;
const kitFor = (cal: string) => PARTS.find((p) => p.slot === 'chambering' && p.caliber === cal)!.id;
/** Short, reference and long barrels for each family: [profile, inches]. */
const BARRELS: Record<string, [string, number][]> = {
  rifle: [['bar_std', 8], ['bar_std', 16], ['bar_long', 26]],
  pistol: [['bar_short', 2.5], ['bar_short', 4.5], ['bar_match', 7]],
  shotgun: [['bar_short', 6], ['bar_std', 18], ['bar_long', 26]],
};
const tiers = [0, 1, 2, 3, 4];

console.log(`Chest hit kills at ${lethal} damage. Armor takes off: ${tiers.slice(1).map((t) => `T${t} ${ARMOR_SLOWS[t]} m/s`).join(', ')}\n`);
console.log(`${'round'.padEnd(26)}${'barrel'.padStart(7)}${'m/s'.padStart(6)}  ${tiers.map((t) => (t ? `T${t}` : 'bare').padStart(8)).join('')}`);
for (const cal of Object.values(CALIBERS)) {
  const base = templateBuild('carbine');
  const parts = { ...base.parts, chambering: kitFor(cal.id) };
  for (const v of AMMO_AVAILABLE[cal.id]) {
    if (AMMO_VARIANTS[v].lessLethal) continue;
    for (const [barrel, len] of BARRELS[cal.family]) {
      const b: Build = { ...base, parts: { ...parts, barrel }, barrelIn: len, layout: 'bullpup', ammo: v };
      const s = computeStats(b);
      const cells = tiers.map((t) => {
        const piece = t ? { id: `chest_${t}`, slows: ARMOR_SLOWS[t], durability: 9, max: 9 } : undefined;
        const d = hitDamage(s.power, armorHit(piece, s.velocity, s.armorMul).velocity);
        return `${Math.round(d)}${d >= lethal ? 'K' : '.'}`.padStart(8);
      });
      console.log(`${`${cal.name} ${AMMO_VARIANTS[v].short}`.padEnd(26)}${`${len} in`.padStart(7)}${String(Math.round(s.velocity)).padStart(6)}  ${cells.join('')}`);
    }
  }
}
