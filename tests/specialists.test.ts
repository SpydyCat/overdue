import { describe, expect, it } from 'vitest';
import { CONFIG } from '../src/config';
import { BUILDING_TYPES } from '../src/data/buildingTypes';
import { ENEMY_TYPES } from '../src/data/enemies';
import { ENEMY_WEAPONS } from '../src/data/enemyLoadouts';
import { ENEMY_ARMOR_MAX, ENEMY_TIERS, TIER_ORDER } from '../src/data/enemyTiers';
import { PREFABS } from '../src/data/prefabs';
import { ROLES, ROLE_ORDER } from '../src/data/specialists';
import { DIFFICULTIES } from '../src/data/missionTags';
import { breakCamera, loopCamera, makeCamera, updateCamera } from '../src/logic/cameras';
import { generateBuilding } from '../src/logic/building';
import { makeCharacter } from '../src/logic/character';
import { spawnBullet, stepBullet } from '../src/logic/combat';
import { tierType } from '../src/logic/enemyTier';
import { Rng } from '../src/logic/rng';
import { parseRoom } from '../src/logic/room';
import { baseCode, parseSeedString } from '../src/logic/seed';
import { canTakeRole, pickRole, roleArmor, roleType, shieldCovers, shieldStops } from '../src/logic/specialists';
import { computeStats, recipeBuild } from '../src/logic/weapons';
import { building, combatCfg } from './helpers';

const DIFFS = Object.keys(DIFFICULTIES) as (keyof typeof CONFIG.difficulty)[];
const SEEDS = Array.from({ length: 120 }, (_, i) => `${baseCode(i * 2654435761 + 91)}-${DIFFS[i % DIFFS.length]}-SSNT-NLL`);

describe('specialist roles', () => {
  it('every role weapon builds exactly as written (no silent fall back to the base gun)', () => {
    for (const role of Object.values(ROLES)) {
      for (const [id] of role.weapons) {
        const preset = ENEMY_WEAPONS[id];
        expect(preset, id).toBeDefined();
        const b = recipeBuild(preset);
        for (const [slot, part] of Object.entries(preset.parts)) expect(b.parts[slot as keyof typeof b.parts], `${id} ${slot}`).toBe(part);
      }
    }
    const mg = computeStats(recipeBuild(ENEMY_WEAPONS.heavy_mg));
    expect(mg.mode).toBe('auto');
    expect(mg.capacity).toBe(100);
  });

  it('only guards tough enough take a role, and marksmen only hold a post', () => {
    expect(canTakeRole(ROLES.shield, 'tweaker', true)).toBe(false);
    expect(canTakeRole(ROLES.shield, 'wage', false)).toBe(true);
    expect(canTakeRole(ROLES.heavy, 'wage', true)).toBe(false);
    expect(canTakeRole(ROLES.heavy, 'merc', false)).toBe(true);
    expect(canTakeRole(ROLES.marksman, 'grunt', false)).toBe(false);
    expect(canTakeRole(ROLES.marksman, 'grunt', true)).toBe(true);
    expect(canTakeRole(ROLES.marksman, undefined, true)).toBe(false);
  });

  it('picking a role takes exactly one roll, whatever comes out', () => {
    const chances = { shield: 0.2, heavy: 0.2, marksman: 0.2 };
    for (const tier of [...TIER_ORDER, undefined]) {
      for (const posted of [true, false]) {
        const a = new Rng(7);
        pickRole(chances, tier, posted, a);
        const b = new Rng(7);
        b.next();
        expect(a.next()).toBe(b.next());
      }
    }
    // Over many guards the mix is about what the chances say.
    const rng = new Rng(3);
    const n = 20000;
    const got: Record<string, number> = {};
    for (let i = 0; i < n; i++) {
      const r = pickRole(chances, 'merc', true, rng);
      got[r ?? 'none'] = (got[r ?? 'none'] ?? 0) + 1;
    }
    for (const id of ROLE_ORDER) expect(got[id] / n).toBeCloseTo(0.2, 1);
    expect(got.none / n).toBeCloseTo(0.4, 1);
  });

  it('a heavy never breaks, walks slower, and wears plate everywhere (capped like any guard)', () => {
    const t = roleType(tierType(ENEMY_TYPES.guard, ENEMY_TIERS.grunt), ROLES.heavy);
    expect(t.nerve!.breakMul).toBe(0);
    expect(t.speedMul).toBeLessThan(1);
    expect(t.role).toBe('heavy');
    const armor = roleArmor(['chest_1', 'leg_4'], ROLES.heavy);
    for (const z of ['head', 'chest', 'arm', 'leg']) expect(armor).toContain(`${z}_${Math.min(ENEMY_ARMOR_MAX, 3)}`);
  });

  it('a marksman sees further down a narrower cone', () => {
    const base = tierType(ENEMY_TYPES.guard, ENEMY_TIERS.grunt);
    const t = roleType(base, ROLES.marksman);
    expect(t.sightRange).toBeGreaterThan(base.sightRange);
    expect(t.fov).toBeLessThan(base.fov);
  });
});

describe('riot shields', () => {
  const holder = () => {
    const c = makeCharacter('s', 'enemy', { x: 200, y: 0 }, Math.PI, 14, 0); // facing the shooter at x=0
    c.shield = { arc: ROLES.shield.shield!.arc, up: true };
    return c;
  };

  it('stop rounds from the front, not from behind or once dropped', () => {
    const c = holder();
    expect(shieldStops(c, { x: 1600, y: 0 })).toBe(true); // coming from the left, where he faces
    expect(shieldStops(c, { x: -1600, y: 0 })).toBe(false); // from behind
    expect(shieldCovers(c, { x: 0, y: 30 })).toBe(true);
    expect(shieldCovers(c, { x: 400, y: 0 })).toBe(false);
    c.downFor = 2;
    expect(shieldStops(c, { x: 1600, y: 0 })).toBe(false);
  });

  it('a round into the shield stops there and hurts nobody', () => {
    const shooter = makeCharacter('p', 'player', { x: 0, y: 0 }, 0, 14, 0);
    for (let i = 0; i < 40; i++) {
      const c = holder();
      const b = spawnBullet(shooter, 0, 1600);
      const ev = stepBullet(b, 0.5, [], [shooter, c], combatCfg(), new Rng(i), () => 'p');
      expect(ev.map((e) => e.type)).toEqual(['shield']);
      expect(c.alive).toBe(true);
      expect(c.wounds.zones).toEqual([]);
    }
    // From behind, the shield does nothing.
    const c = holder();
    c.facing = 0;
    let hurt = 0;
    for (let i = 0; i < 40; i++) {
      const b = spawnBullet(shooter, 0, 1600);
      const ev = stepBullet(b, 0.5, [], [shooter, c], combatCfg(), new Rng(i), () => 'p');
      expect(ev.some((e) => e.type === 'shield')).toBe(false);
      if (ev.some((e) => e.type === 'hit' || e.type === 'blocked')) hurt++;
    }
    expect(hurt).toBeGreaterThan(0);
  });
});

describe('security cameras', () => {
  const cc = CONFIG.cameras;

  it('calls the alarm after watching you for a moment, faster up close', () => {
    const time = (d: number) => {
      const cam = makeCamera('c', { x: 0, y: 0 }, 0, 0);
      for (let t = 0; t < 10; t += 1 / 60) if (updateCamera(cam, 1 / 60, [{ x: d, y: 0 }], cc)) return t;
      return Infinity;
    };
    const far = time(cc.range * 0.95);
    const near = time(cc.range * 0.1);
    expect(far).toBeGreaterThan(cc.noticeTime * 0.9);
    expect(near).toBeLessThan(far);
    expect(far).toBeLessThan(10);
  });

  it('loses interest when you get out of sight, and sweeps within its arc', () => {
    const cam = makeCamera('c', { x: 0, y: 0 }, 1, 0);
    for (let i = 0; i < 30; i++) updateCamera(cam, 1 / 60, [{ x: 100, y: 100 }], cc);
    expect(cam.awareness).toBeGreaterThan(0);
    for (let i = 0; i < 600; i++) {
      updateCamera(cam, 1 / 60, [], cc);
      let d = cam.facing - 1;
      while (d > Math.PI) d -= Math.PI * 2;
      while (d < -Math.PI) d += Math.PI * 2;
      expect(Math.abs(d)).toBeLessThanOrEqual(cc.sweep + 0.6); // it may lag a little behind after tracking you
    }
    expect(cam.awareness).toBe(0);
  });

  it('a looped or shot-out camera never calls anyone', () => {
    for (const off of [loopCamera, breakCamera]) {
      const cam = makeCamera('c', { x: 0, y: 0 }, 0, 0);
      off(cam);
      for (let i = 0; i < 600; i++) expect(updateCamera(cam, 1 / 60, [{ x: 30, y: 0 }], cc)).toBeNull();
    }
  });
});

describe('specialists and cameras in buildings', () => {
  it('roles go only to guards who can take them, and marksmen hold a post', () => {
    let roles = 0;
    for (const s of SEEDS) {
      for (const g of building(s).data.guards) {
        if (!g.role) continue;
        roles++;
        const role = ROLES[g.role as keyof typeof ROLES];
        expect(canTakeRole(role, g.tier as never, !g.route), `${s} ${g.role} on ${g.tier}`).toBe(true);
      }
    }
    expect(roles).toBeGreaterThan(10);
  });

  it('roles and cameras never move a guard or change a tier', () => {
    for (const s of SEEDS.slice(0, 60)) {
      const seed = parseSeedString(s);
      if (!seed.ok) throw new Error(seed.error);
      const diff = CONFIG.difficulty[seed.seed.difficulty];
      const plain = generateBuilding(seed.seed, CONFIG.building, { ...diff, roles: undefined, cameras: undefined }, PREFABS, { civ: CONFIG.civilians, types: BUILDING_TYPES, extraGuards: CONFIG.modifiers.extraGuards });
      const full = building(s);
      expect(full.data.rows).toEqual(plain.data.rows);
      expect(full.data.guards.map(({ role: _r, ...g }) => g)).toEqual(plain.data.guards);
    }
  });

  it('cameras sit on floor in a corner of a room, with a console when there are any', () => {
    let withCams = 0;
    for (const s of SEEDS) {
      const b = building(s);
      const cams = b.data.cameras ?? [];
      const diff = CONFIG.difficulty[s.split('-')[1] as keyof typeof CONFIG.difficulty];
      const mul = BUILDING_TYPES.find((t) => t.id === b.type)?.cameraMul ?? 1;
      expect(cams.length, s).toBeLessThanOrEqual(Math.round(diff.cameras[1] * mul));
      if (mul === 0 || diff.cameras[1] === 0) expect(cams.length, s).toBe(0);
      const room = parseRoom(b.data, CONFIG.tileSize); // throws if a camera or the console is not on floor
      if (cams.length) {
        withCams++;
        expect(room.console, s).not.toBeNull();
      }
      for (const c of room.cameras) expect(Number.isFinite(c.facing)).toBe(true);
    }
    expect(withCams).toBeGreaterThan(SEEDS.length / 3);
  });
});
