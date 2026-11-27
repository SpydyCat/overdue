// All tunable numbers live here.
export const CONFIG = {
  view: {
    width: 960,
    height: 540,
    background: '#1b1d22',
  },
  tileSize: 32,
  player: {
    hitRadius: 14, // px, bullets inside this circle get resolved against body zones
    collisionRadius: 11, // px, physics body against walls
    maxSpeed: 200, // px/s
    acceleration: 1800, // px/s^2 while a key is held
    deceleration: 2400, // px/s^2 when no key is held
    weapons: ['silenced', 'pistol'], // starting slots, switch with 1 / 2 / Q
    pickupRadius: 18, // px, walk over a dropped weapon to pick it up
  },
  enemy: {
    hitRadius: 14,
    collisionRadius: 11,
    type: 'guard',
  },
  colors: {
    wall: 0x5a5f6b,
    floor: 0x2a2d34,
    player: { chest: 0x4fc3f7, arm: 0x81d4fa, leg: 0x1e5f7a, head: 0xe0c09a },
    enemy: { chest: 0xd9534f, arm: 0xe57f7b, leg: 0x6e2624, head: 0xd6b48c },
    wounded: 0xff2a2a,
    dead: 0x55433f,
    bullet: 0xfff3b0,
    enemyBullet: 0xffa060,
    blood: 0x9e1b1b,
    weapon: 0x222222,
  },

  /**
   * Body zones in the character's local frame: +x is facing, +y is the character's right.
   * Higher `layer` draws on top and hides lower layers, so visible area (the hit weight)
   * is computed from what is left uncovered. Kinds map to the effects in `wounds`.
   */
  body: {
    zones: [
      { id: 'legL', kind: 'leg', layer: 0, shape: { type: 'rect', x: 4, y: -4, w: 13, h: 6 } },
      { id: 'legR', kind: 'leg', layer: 0, shape: { type: 'rect', x: -4, y: 4, w: 13, h: 6 } },
      { id: 'chest', kind: 'chest', layer: 1, shape: { type: 'ellipse', x: 0, y: 0, rx: 7, ry: 11 } },
      { id: 'armL', kind: 'arm', layer: 2, shape: { type: 'rect', x: 6, y: -8.5, w: 12, h: 4 } },
      { id: 'armR', kind: 'arm', layer: 2, shape: { type: 'rect', x: 6, y: 8.5, w: 12, h: 4 } },
      { id: 'head', kind: 'head', layer: 3, shape: { type: 'circle', x: 0.5, y: 0, r: 4.5 } },
    ],
    impactRadius: 2.5, // px, a zone is a candidate if it lies within this of the impact point
    impactScatter: 2, // px, random jitter on the impact point
    areaSampleStep: 0.25, // px, grid step for the visible-area estimate
  },

  wounds: {
    head: { lethal: true },
    chest: { lethal: true },
    arm: {
      lethal: false,
      swayPerWound: 0.07, // rad of aim wobble amplitude per arm wound
      spreadPerWound: 0.035, // rad of extra shot spread per arm wound
      dropChance: 0.3, // chance an arm hit knocks the weapon out of the hands
      maxStacks: 3,
    },
    leg: {
      lethal: false,
      speedMulPerWound: 0.7, // max speed multiplied by this per leg wound
      accelMulPerWound: 0.6,
      stumbleRatePerWound: 1.2, // stumbles per second per leg wound
      stumbleImpulse: 140, // px/s sideways kick per stumble
      maxStacks: 3,
    },
    swayFrequency: 1.6, // Hz-ish base frequency of the aim wobble
  },

  /** Guard behaviour. Per-type perception lives in data/enemies.ts. */
  ai: {
    closeSenseRadius: 34, // px, guards notice you this close even outside their cone
    awarenessNearBonus: 3, // awareness rate multiplier grows by up to this much as you get closer
    awarenessDecay: 0.2, // per second when not seeing you
    suspiciousThreshold: 0.3, // awareness at which a calm guard comes to look
    heightenedRateMul: 1.6, // awareness builds faster while suspicious or searching
    walkSpeed: 75, // px/s calm and investigating
    runSpeed: 150, // px/s alert or searching
    calmTurnSpeed: 3.5, // rad/s
    waypointReach: 6, // px
    repathDistance: 24, // px, a goal that moves further than this triggers a new path
    routePause: 1.2, // s pause at each patrol waypoint
    idleSweepAngle: 0.7, // rad either side of the post facing
    idleSweepPeriod: 5, // s per full look-around
    investigateLookTime: 3, // s looking around at the investigated spot
    searchDuration: 12, // s searching before calming down
    searchRadius: 220, // px around the last known position
    searchPause: 1.2, // s looking around at each search spot
    allyAlertRadius: 320, // px, guards that become alert warn others within this radius
    friendlyFireMargin: 6, // px beyond an ally's hit radius that blocks a guard's shot
  },

  pathfinding: {
    clearance: 12, // px, body radius used when smoothing paths
  },

  noise: {
    debugDisplayMs: 800, // how long a noise ring stays on the debug overlay
  },

  bullets: {
    maxRange: 1400, // px before a bullet fizzles
    tracerLength: 18, // px
    muzzleOffset: 18, // px forward from the character's centre
  },

  feedback: {
    hitShake: { duration: 120, intensity: 0.006 },
    muzzleFlashMs: 50,
    floatTextMs: 700,
  },

  camera: {
    lerp: 0.12, // 0..1, lower is smoother
    deadzone: { width: 80, height: 60 },
    aimLookAhead: 0.25, // camera drifts toward the cursor by this fraction
  },
  debug: {
    startVisible: false,
  },
} as const;

export type ZoneKind = 'head' | 'chest' | 'arm' | 'leg';
