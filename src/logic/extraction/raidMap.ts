// Raid maps for desert extraction: a grid of square chunks around a central drop and extraction
// zone. Each ordinary chunk is drawn from a template; points of interest (POIs) are placed at
// random in rings 1..3; the centre is one of five extraction sites. Everything comes from the
// seed, and the generator re-rolls a layout until every POI and container can be reached on foot
// from the drop. No Phaser here.
//
// Tiles use the room legend (logic/room.ts): ',' ground, '%' outdoor cover, '#' building wall,
// '.' indoor floor, 'D' door, 'P' the drop point.
import { CHUNK_TEMPLATES, POI_BY_ID, SITES, WILD_LOOT, BOSSES, type ChunkTemplate, type FactionId, type PoiData, type SiteData } from '../../data/extraction/world';
import { Rng, parseSeed } from '../rng';
import { lootItem, presetWeapon, armorItem, type Item, type UidSource } from './items';
import { rollContainer, type TierWeights } from './loot';

export type Tile = [number, number];
export interface TileRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface ChunkInfo {
  cx: number;
  cy: number;
  ring: number;
  template: string; // chunk template id, 'poi', or 'site'
  poi?: string;
}

export interface PlacedPoi {
  id: string;
  cx: number; // top-left chunk
  cy: number;
  size: number;
  ring: number; // nearest ring any of its chunks is in
  rect: TileRect; // tiles
  centre: Tile;
}

export interface Container {
  id: string;
  tile: Tile;
  items: Item[];
  kind: 'crate' | 'locked' | 'body';
  poi?: string;
}

export interface SquadMember {
  tile: Tile;
  facing: number; // degrees
  boss?: string; // BOSSES id
}

export interface Squad {
  id: string;
  faction: FactionId;
  members: SquadMember[];
  route: Tile[]; // empty: they hold their posts
  ring: number;
  poi?: string;
}

/** A small outpost out in the wasteland: shacks with crates and a few guards. */
export interface Outpost {
  cx: number; // chunk
  cy: number;
  ring: number;
  centre: Tile;
  inside: TileRect[]; // building interiors
}

export interface RaidMap {
  seed: string;
  attempt: number; // how many layouts were thrown away before this one
  grid: number; // chunks across
  chunk: number; // tiles per chunk
  rows: string[];
  shade: Uint8Array; // 1 where a tile is shaded (indoors, under awnings, by wrecks and palms)
  noHeat: TileRect[]; // underground: no heat at all
  chunks: ChunkInfo[];
  pois: PlacedPoi[];
  site: SiteData;
  zone: TileRect; // the drop and extraction zone
  spawn: Tile;
  containers: Container[];
  squads: Squad[];
  wells: Tile[];
  stall: Tile | null;
  outposts: Outpost[];
}

export interface RaidMapParams {
  seed: string;
  grid: number;
  /** POI ids the player has unlocked. */
  pool: string[];
  tier1Only: boolean;
  /** Co-op: extra players add enemies and loot. */
  players?: number;
}

export interface RaidMapConfig {
  chunkTiles: number;
  zoneTiles: number;
  poiCount: readonly [number, number];
  maxHighTierInRing1: number;
  reachRerolls: number;
  rings: readonly { patrols: readonly [number, number]; factions: Readonly<Record<string, number>> }[];
  patrolSize: readonly [number, number];
  enemiesPerPlayer: number;
  lootPerPlayer: number;
  outposts: { chance: readonly number[]; crates: readonly [number, number]; guards: readonly (readonly [number, number])[] };
}

const PASSABLE = (c: string) => c !== '#' && c !== '%';

export function ringOf(cx: number, cy: number, grid: number): number {
  const c = Math.floor(grid / 2);
  return Math.max(Math.abs(cx - c), Math.abs(cy - c));
}

/** Generate a raid map. Throws if no valid layout turns up in `reachRerolls` tries. */
export function generateRaidMap(params: RaidMapParams, cfg: RaidMapConfig): RaidMap {
  for (let attempt = 0; attempt < cfg.reachRerolls; attempt++) {
    const map = tryLayout(params, cfg, attempt);
    if (map && reachable(map)) return map;
  }
  throw new Error(`no reachable raid layout for ${params.seed}`);
}

// ---------------------------------------------------------------- drawing helpers

class Canvas {
  readonly W: number;
  readonly H: number;
  readonly t: string[][];
  readonly shade: Uint8Array;
  constructor(size: number) {
    this.W = size;
    this.H = size;
    this.t = Array.from({ length: size }, () => Array<string>(size).fill(','));
    this.shade = new Uint8Array(size * size);
  }
  in(x: number, y: number) {
    return x >= 1 && y >= 1 && x < this.W - 1 && y < this.H - 1; // the map edge stays open ground
  }
  get(x: number, y: number) {
    return this.t[y]?.[x] ?? '#';
  }
  put(x: number, y: number, ch: string) {
    if (this.in(x, y)) this.t[y][x] = ch;
  }
  fill(r: TileRect, ch: string) {
    for (let y = r.y; y < r.y + r.h; y++) for (let x = r.x; x < r.x + r.w; x++) this.put(x, y, ch);
  }
  shadeRect(r: TileRect) {
    for (let y = r.y; y < r.y + r.h; y++) for (let x = r.x; x < r.x + r.w; x++) if (x >= 0 && y >= 0 && x < this.W && y < this.H) this.shade[y * this.W + x] = 1;
  }
  free(r: TileRect) {
    for (let y = r.y; y < r.y + r.h; y++) for (let x = r.x; x < r.x + r.w; x++) if (!this.in(x, y) || this.get(x, y) !== ',') return false;
    return true;
  }
}

/** A walled building with doors on random sides; optional partition walls with doors. */
function building(cv: Canvas, r: TileRect, rng: Rng, doors = 2, partitions = 0): TileRect {
  cv.fill({ x: r.x - 1, y: r.y - 1, w: r.w + 2, h: r.h + 2 }, ','); // a path all the way round
  cv.fill(r, '#');
  const inner = { x: r.x + 1, y: r.y + 1, w: r.w - 2, h: r.h - 2 };
  cv.fill(inner, '.');
  cv.shadeRect(r);
  const sides = rng.shuffle([0, 1, 2, 3]);
  for (let i = 0; i < Math.max(1, doors); i++) {
    const s = sides[i % 4];
    if (s === 0) cv.put(rng.int(r.x + 1, r.x + r.w - 2), r.y, 'D');
    if (s === 1) cv.put(rng.int(r.x + 1, r.x + r.w - 2), r.y + r.h - 1, 'D');
    if (s === 2) cv.put(r.x, rng.int(r.y + 1, r.y + r.h - 2), 'D');
    if (s === 3) cv.put(r.x + r.w - 1, rng.int(r.y + 1, r.y + r.h - 2), 'D');
  }
  for (let p = 0; p < partitions; p++) {
    if (inner.w >= 7 && (p % 2 === 0 || inner.h < 7)) {
      const x = rng.int(inner.x + 3, inner.x + inner.w - 4);
      for (let y = inner.y; y < inner.y + inner.h; y++) cv.put(x, y, '#');
      cv.put(x, rng.int(inner.y + 1, inner.y + inner.h - 2), 'D');
    } else if (inner.h >= 7) {
      const y = rng.int(inner.y + 3, inner.y + inner.h - 4);
      for (let x = inner.x; x < inner.x + inner.w; x++) cv.put(x, y, '#');
      cv.put(rng.int(inner.x + 1, inner.x + inner.w - 2), y, 'D');
    }
  }
  return inner;
}

function rocks(cv: Canvas, x: number, y: number, rng: Rng) {
  const n = rng.int(3, 8);
  let px = x;
  let py = y;
  for (let i = 0; i < n; i++) {
    cv.put(px, py, '%');
    px += rng.int(-1, 1);
    py += rng.int(-1, 1);
  }
}

function wreck(cv: Canvas, x: number, y: number, rng: Rng) {
  const horiz = rng.next() < 0.5;
  const r = horiz ? { x, y, w: 3, h: 2 } : { x, y, w: 2, h: 3 };
  if (!cv.free({ x: r.x - 1, y: r.y - 1, w: r.w + 2, h: r.h + 2 })) return;
  cv.fill(r, '%');
  cv.shadeRect({ x: r.x - 1, y: r.y - 1, w: r.w + 2, h: r.h + 2 });
}

// ---------------------------------------------------------------- one layout

function tryLayout(params: RaidMapParams, cfg: RaidMapConfig, attempt: number): RaidMap | null {
  const rng = new Rng(parseSeed(`${params.seed}#${attempt}`));
  const G = params.grid;
  const C = cfg.chunkTiles;
  const mid = Math.floor(G / 2);
  const cv = new Canvas(G * C);
  const chunkRect = (cx: number, cy: number, size = 1): TileRect => ({ x: cx * C, y: cy * C, w: size * C, h: size * C });

  // ---- which POIs, and where
  const pool = params.pool.map((id) => POI_BY_ID[id]).filter((p): p is PoiData => !!p && (!params.tier1Only || p.tier === 1));
  const wanted = Math.min(pool.length, rng.int(cfg.poiCount[0], cfg.poiCount[1]));
  const chosen = rng.shuffle(pool).slice(0, wanted).sort((a, b) => b.size - a.size);
  const placed: PlacedPoi[] = [];
  const occupied: [number, number][] = [];
  let highInRing1 = 0;
  for (const p of chosen) {
    const spots: [number, number][] = [];
    for (let cy = 0; cy + p.size <= G; cy++) {
      for (let cx = 0; cx + p.size <= G; cx++) {
        const cells: [number, number][] = [];
        for (let j = 0; j < p.size; j++) for (let i = 0; i < p.size; i++) cells.push([cx + i, cy + j]);
        if (cells.some(([x, y]) => ringOf(x, y, G) === 0)) continue;
        // At least one empty chunk between POIs.
        if (cells.some(([x, y]) => occupied.some(([ox, oy]) => Math.max(Math.abs(ox - x), Math.abs(oy - y)) < 2))) continue;
        const ring = Math.min(...cells.map(([x, y]) => ringOf(x, y, G)));
        if (ring === 1 && p.tier >= 3 && highInRing1 >= cfg.maxHighTierInRing1) continue;
        spots.push([cx, cy]);
      }
    }
    if (!spots.length) continue;
    const [cx, cy] = rng.pick(spots);
    const rect = chunkRect(cx, cy, p.size);
    const ring = Math.min(...Array.from({ length: p.size * p.size }, (_, k) => ringOf(cx + (k % p.size), cy + Math.floor(k / p.size), G)));
    if (ring === 1 && p.tier >= 3) highInRing1++;
    for (let j = 0; j < p.size; j++) for (let i = 0; i < p.size; i++) occupied.push([cx + i, cy + j]);
    placed.push({ id: p.id, cx, cy, size: p.size, ring, rect, centre: [rect.x + Math.floor(rect.w / 2), rect.y + Math.floor(rect.h / 2)] });
  }
  if (placed.length < Math.min(wanted, 3)) return null;
  const poiAt = (cx: number, cy: number) => placed.find((p) => cx >= p.cx && cx < p.cx + p.size && cy >= p.cy && cy < p.cy + p.size);

  // ---- the site, roads and the river
  const site = rng.pick(SITES);
  const roadRow = site.layout === 'junction' ? mid : rng.int(0, G - 1);
  const roadCol = site.layout === 'junction' ? mid : rng.next() < 0.5 ? rng.int(0, G - 1) : -1;
  let riverRow = rng.int(0, G - 1);
  if (riverRow === roadRow) riverRow = (riverRow + 2) % G;

  const chunks: ChunkInfo[] = [];
  const ordinary = CHUNK_TEMPLATES.filter((t) => t.weight > 0);
  for (let cy = 0; cy < G; cy++) {
    for (let cx = 0; cx < G; cx++) {
      const ring = ringOf(cx, cy, G);
      const poi = poiAt(cx, cy);
      let template: string;
      if (ring === 0) template = 'site';
      else if (poi) template = 'poi';
      else if (cy === roadRow || cx === roadCol) template = 'road';
      else if (cy === riverRow) template = 'riverbed';
      else template = rng.weighted(ordinary, (t) => t.weight).id;
      chunks.push({ cx, cy, ring, template, ...(poi ? { poi: poi.id } : {}) });
    }
  }

  // ---- draw ordinary chunks, some with an outpost
  const outposts: Outpost[] = [];
  for (const ch of chunks) {
    const t = CHUNK_TEMPLATES.find((x) => x.id === ch.template);
    if (!t) continue;
    drawChunk(cv, chunkRect(ch.cx, ch.cy), t, rng, ch.cy === roadRow || ch.cx === roadCol);
    const chance = cfg.outposts.chance[Math.min(cfg.outposts.chance.length - 1, ch.ring)] ?? 0;
    if (rng.next() < chance) {
      const o = drawOutpost(cv, chunkRect(ch.cx, ch.cy), rng);
      if (o.inside.length) outposts.push({ cx: ch.cx, cy: ch.cy, ring: ch.ring, ...o });
    }
  }

  // ---- draw POIs and the site
  const wells: Tile[] = [];
  const noHeat: TileRect[] = [];
  let stall: Tile | null = null;
  const poiInside = new Map<string, TileRect[]>(); // building interiors, for loot and garrisons
  for (const p of placed) {
    const data = POI_BY_ID[p.id];
    cv.fill({ x: p.rect.x + 1, y: p.rect.y + 1, w: p.rect.w - 2, h: p.rect.h - 2 }, ',');
    const out = drawPoi(cv, p.rect, data, rng);
    poiInside.set(p.id, out.inside);
    wells.push(...out.wells);
    noHeat.push(...out.noHeat);
    if (out.stall) stall = out.stall;
  }
  const zoneSize = cfg.zoneTiles;
  const c0 = mid * C + Math.floor(C / 2);
  const zone: TileRect = { x: c0 - Math.floor(zoneSize / 2), y: c0 - Math.floor(zoneSize / 2), w: zoneSize, h: zoneSize };
  drawSite(cv, chunkRect(mid, mid), zone, site, rng, roadRow === mid, roadCol === mid);
  // A supply shed by the landing site with a few common crates in it.
  const shedRect = { x: zone.x + zone.w + 3, y: zone.y + 1, w: 6, h: 5 };
  const shed = building(cv, shedRect, rng, 2);
  cv.fill(zone, ',');
  const spawn: Tile = [c0, c0];
  cv.put(spawn[0], spawn[1], 'P');

  // ---- loot
  const lootRng = new Rng(parseSeed(`${params.seed}|loot`));
  const src: UidSource = { nextUid: 0 };
  const lootMul = 1 + cfg.lootPerPlayer * Math.max(0, (params.players ?? 1) - 1);
  const containers: Container[] = [];
  const taken = new Set<number>();
  const key = (x: number, y: number) => y * cv.W + x;
  /**
   * A free tile in a rect. Interiors are already inside the walls, so no margin there; out in the
   * open keep a tile off the edge. Tiles by a door are avoided, unless a small room has no other.
   */
  const freeTileIn = (r: TileRect, indoor: boolean, tries = 60): Tile | null => {
    const m = indoor ? 0 : 1;
    if (r.w - 2 * m < 1 || r.h - 2 * m < 1) return null;
    for (let pass = 0; pass < (indoor ? 2 : 1); pass++) {
      for (let i = 0; i < tries; i++) {
        const x = rng.int(r.x + m, r.x + r.w - 1 - m);
        const y = rng.int(r.y + m, r.y + r.h - 1 - m);
        const ch = cv.get(x, y);
        if ((indoor ? ch === '.' : ch === ',') && !taken.has(key(x, y)) && (pass === 1 || !nearDoor(cv, x, y))) {
          taken.add(key(x, y));
          return [x, y];
        }
      }
    }
    return null;
  };
  const addContainer = (tile: Tile | null, weights: TierWeights, rolls: number, kind: Container['kind'], poi?: string, extra: Item[] = []) => {
    if (!tile) return;
    const n = rolls > 0 ? Math.max(1, Math.round(rolls * lootMul)) : 0;
    const items = [...rollContainer(weights, n, lootRng, src), ...extra];
    containers.push({ id: `c${containers.length}`, tile, items, kind, ...(poi ? { poi } : {}) });
  };
  for (let i = 0, n = rng.int(2, 3); i < n; i++) addContainer(freeTileIn(shed, true), { common: 1 }, 1, 'crate');
  // Outposts: the loot out in the open is in their shacks, not lying in the sand.
  for (const o of outposts) {
    for (let i = 0, n = rng.int(cfg.outposts.crates[0], cfg.outposts.crates[1]); i < n; i++) {
      addContainer(freeTileIn(o.inside[i % o.inside.length], true), WILD_LOOT[Math.min(WILD_LOOT.length - 1, o.ring)], 1, 'crate');
    }
  }
  for (const p of placed) {
    const data = POI_BY_ID[p.id];
    const inside = poiInside.get(p.id) ?? [];
    const spot = (i: number) => (inside.length ? freeTileIn(inside[i % inside.length], true) : null) ?? freeTileIn(p.rect, false);
    for (let i = 0; i < data.containers; i++) addContainer(spot(i), data.loot, 1, 'crate', p.id);
    for (const g of data.guaranteed ?? []) addContainer(spot(data.containers), {}, 0, 'crate', p.id, [lootItem(src, g)]);
    if (data.boss) addContainer(spot(0), { rare: 0.3, epic: 0.5, contraband: 0.2 }, 2, 'locked', p.id);
  }

  // ---- enemies
  const enemyMul = 1 + cfg.enemiesPerPlayer * Math.max(0, (params.players ?? 1) - 1);
  const squads: Squad[] = [];
  const pickFaction = (weights: Readonly<Record<string, number>>): FactionId | null => {
    const ids = Object.keys(weights).filter((k) => weights[k] > 0);
    return ids.length ? (rng.weighted(ids, (k) => weights[k]) as FactionId) : null;
  };
  const member = (r: TileRect, indoor: boolean): SquadMember | null => {
    const tile = (indoor ? freeTileIn(r, true) : null) ?? freeTileIn(r, false);
    return tile ? { tile, facing: rng.pick([0, 90, 180, 270]) } : null;
  };
  for (const ch of chunks) {
    if (ch.template === 'site' || ch.template === 'poi') continue;
    const ringCfg = cfg.rings[Math.min(cfg.rings.length - 1, ch.ring)];
    const r = chunkRect(ch.cx, ch.cy);
    for (let i = 0, n = rng.int(ringCfg.patrols[0], ringCfg.patrols[1]); i < n; i++) {
      const faction = pickFaction(ringCfg.factions);
      if (!faction) continue;
      const size = Math.max(1, Math.round(rng.int(cfg.patrolSize[0], cfg.patrolSize[1]) * enemyMul));
      const home = freeTileIn(r, false);
      if (!home) continue;
      const box = { x: home[0] - 3, y: home[1] - 3, w: 7, h: 7 };
      const members = Array.from({ length: size }, () => member(box, false)).filter((m): m is SquadMember => !!m);
      const away = freeTileIn(r, false);
      squads.push({ id: `s${squads.length}`, faction, members, route: away ? [home, away] : [], ring: ch.ring });
    }
  }
  for (const o of outposts) {
    const [lo, hi] = cfg.outposts.guards[Math.min(cfg.outposts.guards.length - 1, o.ring)];
    const n = Math.round(rng.int(lo, hi) * enemyMul);
    const faction = pickFaction(cfg.rings[Math.min(cfg.rings.length - 1, o.ring)].factions);
    if (!n || !faction) continue;
    const around = { x: o.centre[0] - 8, y: o.centre[1] - 7, w: 16, h: 14 };
    const members = Array.from({ length: n }, (_, i) => member(i % 2 === 0 ? o.inside[0] : around, i % 2 === 0)).filter((m): m is SquadMember => !!m);
    squads.push({ id: `s${squads.length}`, faction, members, route: [], ring: o.ring });
  }
  for (const p of placed) {
    const data = POI_BY_ID[p.id];
    const inside = poiInside.get(p.id) ?? [];
    const n = Math.round(rng.int(data.garrison[0], data.garrison[1]) * enemyMul);
    const members: SquadMember[] = [];
    for (let i = 0; i < n; i++) {
      const m = inside.length && rng.next() < 0.6 ? member(inside[i % inside.length], true) : member(p.rect, false);
      if (m) members.push(m);
    }
    squads.push({ id: `s${squads.length}`, faction: data.faction, members, route: [], ring: p.ring, poi: p.id });
    if (data.boss) {
      const boss = BOSSES[data.boss];
      const room = inside.length ? inside.reduce((a, b) => (a.w * a.h >= b.w * b.h ? a : b)) : p.rect;
      const bossM = member(room, true);
      if (bossM) {
        bossM.boss = boss.id;
        const escort = Array.from({ length: Math.round(boss.escort * enemyMul) }, () => member(room, true)).filter((m): m is SquadMember => !!m);
        squads.push({ id: `s${squads.length}`, faction: boss.faction, members: [bossM, ...escort], route: [], ring: p.ring, poi: p.id });
      }
    }
  }

  // Item ids from the map are namespaced by the raid seed, so they never clash with yours.
  for (const c of containers) for (const it of c.items) it.uid = `${params.seed}#${it.uid}`;

  return {
    seed: params.seed,
    attempt,
    grid: G,
    chunk: C,
    rows: cv.t.map((r) => r.join('')),
    shade: cv.shade,
    noHeat,
    chunks,
    pois: placed,
    site,
    zone,
    spawn,
    containers,
    squads,
    wells,
    stall,
    outposts,
  };
}

function nearDoor(cv: Canvas, x: number, y: number): boolean {
  for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) if (cv.get(x + i, y + j) === 'D') return true;
  return false;
}

/** A boss's guaranteed drop, as items. */
export function bossDrop(bossId: string, src: UidSource): Item[] {
  const b = BOSSES[bossId];
  if (!b) return [];
  return [
    ...(b.drops.loot ?? []).map((id) => lootItem(src, id)),
    ...(b.drops.armor ?? []).map((id) => armorItem(src, id)),
    ...(b.drops.weapon ? [presetWeapon(src, b.drops.weapon)] : []),
  ];
}

// ---------------------------------------------------------------- chunk templates

function drawChunk(cv: Canvas, r: TileRect, t: ChunkTemplate, rng: Rng, road: boolean) {
  const inner = { x: r.x + 3, y: r.y + 3, w: r.w - 6, h: r.h - 6 }; // chunk edges stay open
  const at = () => [rng.int(inner.x, inner.x + inner.w - 1), rng.int(inner.y, inner.y + inner.h - 1)] as const;
  if (t.canyon) {
    // Two thick rock walls with a pass through the middle and a gap through each wall.
    const vertical = rng.next() < 0.5;
    for (const off of [Math.floor(r.w * 0.3), Math.floor(r.w * 0.7) - 3]) {
      const gapAt = rng.int(8, r.w - 12);
      for (let a = 3; a < r.w - 3; a++) {
        if (a >= gapAt && a < gapAt + 4) continue;
        for (let b = 0; b < 3; b++) {
          if (vertical) cv.put(r.x + off + b, r.y + a, '%');
          else cv.put(r.x + a, r.y + off + b, '%');
        }
      }
    }
  }
  for (let i = 0; i < t.ridges; i++) {
    const vertical = rng.next() < 0.5;
    const line = rng.int(8, r.w - 9);
    const gaps = [rng.int(4, r.w / 2 - 4), rng.int(r.w / 2, r.w - 8)];
    for (let a = 3; a < r.w - 3; a++) {
      if (gaps.some((g) => a >= g && a < g + 4)) continue;
      for (let b = 0; b < 2; b++) {
        if (vertical) cv.put(r.x + line + b, r.y + a, '%');
        else cv.put(r.x + a, r.y + line + b, '%');
      }
    }
  }
  for (let i = 0, n = rng.int(t.rocks[0], t.rocks[1]); i < n; i++) {
    const [x, y] = at();
    rocks(cv, x, y, rng);
  }
  for (let i = 0, n = rng.int(t.bushes[0], t.bushes[1]); i < n; i++) {
    const [x, y] = at();
    if (cv.get(x, y) === ',') cv.put(x, y, '%');
  }
  // Roads run along the middle of the chunk, so they line up with the next chunk; wrecks sit on them.
  const midY = r.y + Math.floor(r.h / 2);
  for (let i = 0, n = rng.int(t.wrecks[0], t.wrecks[1]); i < n; i++) {
    const [x, y] = at();
    wreck(cv, x, road ? midY + rng.int(-3, 2) : y, rng);
  }
  for (let i = 0, n = rng.int(t.shacks[0], t.shacks[1]); i < n; i++) {
    const w = rng.int(5, 7);
    const h = rng.int(4, 6);
    const [x, y] = at();
    const rect = { x: Math.min(x, inner.x + inner.w - w), y: Math.min(y, inner.y + inner.h - h), w, h };
    if (cv.free({ x: rect.x - 1, y: rect.y - 1, w: rect.w + 2, h: rect.h + 2 })) building(cv, rect, rng, 1);
  }
}

// ---------------------------------------------------------------- outposts

/** One or two shacks behind a ring of sandbags, somewhere in the chunk. */
function drawOutpost(cv: Canvas, r: TileRect, rng: Rng): { centre: Tile; inside: TileRect[] } {
  const cx = rng.int(r.x + 14, r.x + r.w - 15);
  const cy = rng.int(r.y + 12, r.y + r.h - 13);
  cv.fill({ x: cx - 9, y: cy - 8, w: 19, h: 17 }, ',');
  const inside: TileRect[] = [];
  const w1 = rng.int(5, 7);
  const h1 = rng.int(4, 6);
  inside.push(building(cv, { x: cx - w1 - 1, y: cy - Math.floor(h1 / 2), w: w1, h: h1 }, rng, 2));
  if (rng.next() < 0.6) {
    const w2 = rng.int(5, 6);
    const h2 = rng.int(4, 5);
    inside.push(building(cv, { x: cx + 2, y: cy - Math.floor(h2 / 2) + rng.int(-2, 2), w: w2, h: h2 }, rng, 1));
  }
  // Sandbags in short runs around it, with gaps to get in.
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    if (i % 3 === 2) continue;
    const x = Math.round(cx + Math.cos(a) * 9);
    const y = Math.round(cy + Math.sin(a) * 7.5);
    for (const [dx, dy] of [[0, 0], [1, 0]]) if (cv.get(x + dx, y + dy) === ',') cv.put(x + dx, y + dy, '%');
  }
  return { centre: [cx, cy], inside };
}

// ---------------------------------------------------------------- POIs

interface PoiOut {
  inside: TileRect[];
  wells: Tile[];
  noHeat: TileRect[];
  stall: Tile | null;
}

function drawPoi(cv: Canvas, r: TileRect, p: PoiData, rng: Rng): PoiOut {
  const out: PoiOut = { inside: [], wells: [], noHeat: [], stall: null };
  const m = 4; // margin inside the POI's chunks
  const area = { x: r.x + m, y: r.y + m, w: r.w - 2 * m, h: r.h - 2 * m };
  const place = (w: number, h: number, doors = 2, partitions = 0): TileRect | null => {
    for (let i = 0; i < 40; i++) {
      const rect = { x: rng.int(area.x, area.x + area.w - w), y: rng.int(area.y, area.y + area.h - h), w, h };
      if (cv.free({ x: rect.x - 2, y: rect.y - 2, w: rect.w + 4, h: rect.h + 4 })) {
        const inner = building(cv, rect, rng, doors, partitions);
        out.inside.push(inner);
        return rect;
      }
    }
    return null;
  };
  const structures = (partitions = 0, doors = 2) => {
    const s = p.structures;
    for (let i = 0, n = rng.int(s.count[0], s.count[1]); i < n; i++) place(rng.int(s.w[0], s.w[1]), rng.int(s.h[0], s.h[1]), doors, partitions);
  };
  const cx = r.x + Math.floor(r.w / 2);
  const cy = r.y + Math.floor(r.h / 2);
  switch (p.layout) {
    case 'wells': {
      structures();
      for (let i = 0; i < 3; i++) {
        const x = rng.int(area.x, area.x + area.w - 3);
        const y = rng.int(area.y, area.y + area.h - 3);
        if (cv.free({ x: x - 1, y: y - 1, w: 4, h: 4 })) cv.fill({ x, y, w: 2, h: 2 }, '%'); // pumpjack
      }
      out.wells.push(clearSpot(cv, cx, cy));
      break;
    }
    case 'convoy': {
      for (let x = area.x; x < area.x + area.w - 4; x += rng.int(5, 8)) {
        const y = cy + rng.int(-3, 1);
        if (cv.free({ x: x - 1, y: y - 1, w: 6, h: 4 })) {
          cv.fill({ x, y, w: 4, h: 2 }, '%');
          cv.shadeRect({ x: x - 1, y: y - 1, w: 6, h: 4 });
        }
      }
      structures();
      break;
    }
    case 'oasis': {
      cv.fill({ x: cx - 3, y: cy - 2, w: 6, h: 4 }, '%'); // the pond
      for (let i = 0; i < 9; i++) {
        const a = (i / 9) * Math.PI * 2;
        const x = Math.round(cx + Math.cos(a) * rng.range(6, 10));
        const y = Math.round(cy + Math.sin(a) * rng.range(5, 8));
        if (cv.get(x, y) === ',') {
          cv.put(x, y, '%'); // palm
          cv.shadeRect({ x: x - 2, y: y - 2, w: 5, h: 5 });
        }
      }
      out.wells.push(clearSpot(cv, cx, cy + 4));
      structures();
      break;
    }
    case 'camp': {
      structures(0, 1);
      // The stall: a counter with a clear spot in front of it.
      cv.fill({ x: cx - 2, y: cy - 1, w: 5, h: 1 }, '%');
      cv.shadeRect({ x: cx - 3, y: cy - 2, w: 7, h: 4 });
      out.stall = clearSpot(cv, cx, cy + 1);
      break;
    }
    case 'town': {
      // Blocks of houses along a street grid.
      const street = 5;
      const block = Math.floor((area.w - street) / 3);
      for (let by = 0; by < 3; by++) {
        for (let bx = 0; bx < 3; bx++) {
          if (rng.next() < 0.2) continue; // an empty lot
          const w = Math.min(block - street, rng.int(p.structures.w[0], p.structures.w[1]));
          const h = Math.min(block - street, rng.int(p.structures.h[0], p.structures.h[1]));
          const x = area.x + bx * block + street;
          const y = area.y + by * block + street;
          if (w >= 5 && h >= 5) out.inside.push(building(cv, { x, y, w, h }, rng, 2, rng.int(0, 2)));
        }
      }
      break;
    }
    case 'radar': {
      const tower = place(6, 6, 1);
      void tower;
      place(rng.int(p.structures.w[0], p.structures.w[1]), rng.int(p.structures.h[0], p.structures.h[1]), 2, 1); // the bunker
      for (let i = 0; i < 4; i++) {
        const x = rng.int(area.x, area.x + area.w - 6);
        const y = rng.int(area.y, area.y + area.h - 1);
        for (let k = 0; k < 6; k++) if (cv.get(x + k, y) === ',') cv.put(x + k, y, '%'); // fences
      }
      break;
    }
    case 'mine': {
      const w = Math.min(area.w, rng.int(p.structures.w[0], p.structures.w[1]));
      const h = Math.min(area.h, rng.int(p.structures.h[0], p.structures.h[1]));
      const rect = { x: cx - Math.floor(w / 2), y: cy - Math.floor(h / 2), w, h };
      building(cv, rect, rng, 2);
      // Tunnels: fill with rock, then carve a grid of 3-wide shafts.
      const inner = { x: rect.x + 1, y: rect.y + 1, w: rect.w - 2, h: rect.h - 2 };
      cv.fill(inner, '#');
      const step = 6;
      for (let y = inner.y + 1; y + 3 <= inner.y + inner.h; y += step) cv.fill({ x: inner.x, y, w: inner.w, h: 3 }, '.');
      for (let x = inner.x + 1; x + 3 <= inner.x + inner.w; x += step) {
        if (rng.next() < 0.75) cv.fill({ x, y: inner.y, w: 3, h: inner.h }, '.');
      }
      cv.fill({ x: inner.x, y: inner.y + 1, w: 3, h: inner.h - 2 }, '.'); // a side shaft so every row connects
      // Doors at both ends of the first shaft (it spans the whole width).
      cv.put(rect.x, inner.y + 2, 'D');
      cv.put(rect.x + rect.w - 1, inner.y + 2, 'D');
      out.inside.push(inner);
      out.noHeat.push(rect);
      break;
    }
    case 'airfield': {
      // A runway across the middle (kept clear) and hangars either side of it.
      const runway = { x: area.x, y: cy - 3, w: area.w, h: 6 };
      structures(1, 3);
      cv.fill(runway, ',');
      for (let i = 0; i < 5; i++) {
        const x = rng.int(area.x, area.x + area.w - 3);
        const y = rng.int(area.y, area.y + area.h - 3);
        if (cv.free({ x: x - 1, y: y - 1, w: 5, h: 5 })) cv.fill({ x, y, w: 3, h: 3 }, '%'); // fuel tanks
      }
      break;
    }
  }
  return out;
}

/** Make sure a 3x3 patch of ground around a spot is open, and return the spot. */
function clearSpot(cv: Canvas, x: number, y: number): Tile {
  cv.fill({ x: x - 1, y: y - 1, w: 3, h: 3 }, ',');
  return [x, y];
}

// ---------------------------------------------------------------- extraction sites

function drawSite(cv: Canvas, r: TileRect, zone: TileRect, site: SiteData, rng: Rng, roadEW: boolean, roadNS: boolean) {
  const cx = zone.x + Math.floor(zone.w / 2);
  const cy = zone.y + Math.floor(zone.h / 2);
  const R = Math.floor(r.w / 2) - 4; // how far the site's features reach from the centre
  switch (site.layout) {
    case 'canyon': {
      // Ridges all round with two narrow lanes (east and west).
      for (let a = -R; a <= R; a++) {
        for (let b = 0; b < 3; b++) {
          cv.put(cx + a, cy - R + b, '%');
          cv.put(cx + a, cy + R - b, '%');
          if (Math.abs(a) > 2) {
            cv.put(cx - R + b, cy + a, '%');
            cv.put(cx + R - b, cy + a, '%');
          }
        }
      }
      break;
    }
    case 'junction': {
      // Roads from four sides with wrecks as cover.
      for (let i = 0; i < 10; i++) {
        const along = rng.int(-R, R);
        const side = rng.int(-4, 2);
        if (Math.abs(along) < zone.w) continue;
        if (rng.next() < 0.5) wreck(cv, cx + along, cy + side, rng);
        else wreck(cv, cx + side, cy + along, rng);
      }
      void roadEW;
      void roadNS;
      break;
    }
    case 'railyard': {
      for (const dy of [-R + 3, -6, 7, R - 4]) {
        for (let x = cx - R; x < cx + R; x += 11) cv.fill({ x, y: cy + dy, w: 8, h: 2 }, '%'); // wagons
      }
      building(cv, { x: cx + zone.w, y: cy - 3, w: 6, h: 5 }, rng, 1);
      cv.fill({ x: cx - zone.w - 3, y: cy - 1, w: 3, h: 3 }, '%'); // the water tower
      break;
    }
    case 'reservoir': {
      // A concrete bowl: a wall ring with four ramps.
      const ring = Math.floor(R * 0.7);
      for (let a = -ring; a <= ring; a++) {
        if (Math.abs(a) <= 2) continue; // ramps
        cv.put(cx + a, cy - ring, '#');
        cv.put(cx + a, cy + ring, '#');
        cv.put(cx - ring, cy + a, '#');
        cv.put(cx + ring, cy + a, '#');
      }
      for (let i = 0; i < 6; i++) cv.fill({ x: cx + rng.int(-ring + 3, ring - 5), y: cy + rng.int(-ring + 3, ring - 4), w: 2, h: 1 }, '%');
      break;
    }
    case 'hilltop': {
      for (let i = 0; i < 9; i++) {
        const a = (i / 9) * Math.PI * 2 + rng.range(0, 0.3);
        const d = rng.range(zone.w * 0.8, R);
        const x = Math.round(cx + Math.cos(a) * d);
        const y = Math.round(cy + Math.sin(a) * d);
        const len = rng.int(3, 6);
        const horiz = rng.next() < 0.5;
        for (let k = 0; k < len; k++) cv.put(horiz ? x + k : x, horiz ? y : y + k, '#');
      }
      break;
    }
  }
}

// ---------------------------------------------------------------- reachability

/** Flood fill from the drop over passable tiles. */
export function reachMap(map: Pick<RaidMap, 'rows' | 'spawn'>): Uint8Array {
  const H = map.rows.length;
  const W = map.rows[0].length;
  const seen = new Uint8Array(W * H);
  const stack = [map.spawn[1] * W + map.spawn[0]];
  seen[stack[0]] = 1;
  while (stack.length) {
    const k = stack.pop()!;
    const x = k % W;
    const y = (k - x) / W;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx;
      const ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
      const nk = ny * W + nx;
      if (seen[nk] || !PASSABLE(map.rows[ny][nx])) continue;
      seen[nk] = 1;
      stack.push(nk);
    }
  }
  return seen;
}

/** Every POI has floor that can be reached from the drop, and so does every container. */
export function reachable(map: RaidMap): boolean {
  const W = map.rows[0].length;
  const seen = reachMap(map);
  for (const p of map.pois) {
    let ok = false;
    for (let y = p.rect.y; y < p.rect.y + p.rect.h && !ok; y++) for (let x = p.rect.x; x < p.rect.x + p.rect.w && !ok; x++) ok = seen[y * W + x] === 1;
    if (!ok) return false;
  }
  for (const c of map.containers) if (!seen[c.tile[1] * W + c.tile[0]]) return false;
  // Enemies stuck in rock are dropped rather than failing the layout.
  for (const s of map.squads) s.members = s.members.filter((m) => seen[m.tile[1] * W + m.tile[0]] === 1);
  return true;
}
