// What each round does against each chest armor tier: npx tsx scripts/simulate-armor.ts
// Damage left after the armor, with K where a chest hit kills and . where the armor holds.
// Rows: every caliber and ammo variant at its shortest, reference and longest barrel.
import { CONFIG } from '../src/config';
import { ARMOR_SLOWS } from '../src/data/armor';
import { AMMO_AVAILABLE, AMMO_VARIANTS, CALIBERS } from '../src/data/calibers';
import { PARTS } from '../src/data/weaponParts';
import { armorHit } from '../src/logic/armor';
import { hitDamage } from '../src/logic/combat';
import { computeStats, starterBuild, type Build } from '../src/logic/weapons';

const lethal = CONFIG.ballistics.lethalDamage;
const kitFor = (cal: string) => PARTS.find((p) => p.slot === 'chambering' && p.caliber === cal)!.id;
const heavyAction: Record<string, string> = { 'full-power': 'r_act_bolt', heavy: 'p_act_heavy' };
const tiers = [0, 1, 2, 3, 4];

console.log(`Chest hit kills at ${lethal} damage. Armor takes off: ${tiers.slice(1).map((t) => `T${t} ${ARMOR_SLOWS[t]} m/s`).join(', ')}\n`);
console.log(`${'round'.padEnd(26)}${'barrel'.padStart(7)}${'m/s'.padStart(6)}  ${tiers.map((t) => (t ? `T${t}` : 'bare').padStart(8)).join('')}`);
for (const cal of Object.values(CALIBERS)) {
  const base = starterBuild(cal.weapon);
  const parts = { ...base.parts, chambering: kitFor(cal.id), ...(heavyAction[cal.class] ? { action: heavyAction[cal.class] } : {}) };
  const long = cal.weapon === 'rifle' ? { barrel: 'r_bar_long', len: 26 } : { barrel: 'p_bar_match', len: 7 };
  const short = cal.weapon === 'rifle' ? 8 : 2.5;
  for (const v of AMMO_AVAILABLE[cal.id]) {
    if (AMMO_VARIANTS[v].lessLethal) continue;
    for (const [barrel, len] of [[parts.barrel, short], [parts.barrel, base.barrelIn], [long.barrel, long.len]] as [string, number][]) {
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
