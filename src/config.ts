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
    maxSpeed: 180, // px/s walking
    acceleration: 1800, // px/s^2 while a key is held
    deceleration: 2400, // px/s^2 when no key is held
    sneakMul: 0.5, // C toggles sneaking
    sprintMul: 1.5, // hold Shift; you cannot fire while sprinting
    aimMoveMul: 0.6, // move speed while aiming (right mouse)
    turnRate: 14, // rad/s the aim follows the mouse at 100% handling
    pickupRadius: 18, // px, walk over a dropped weapon to pick it up
    /** Footstep noise radius in tiles, multiplied by armor. */
    footsteps: { sneak: 1, walk: 3, sprint: 8, interval: 0.4 },
  },
  /**
   * What you can see (logic/vision.ts): a cone where you face plus a small ring around you, cut off by
   * walls and closed doors. People outside it are hidden; the map stays visible under the fog.
   */
  vision: {
    fov: 110, // degrees
    range: 16, // tiles
    nearRadius: 1.6, // tiles: you sense anyone this close, even behind you
    rayStepDeg: 1,
    fog: 0.35, // how dark what you cannot see is (the light map darkens it further)
  },
  enemy: {
    hitRadius: 14,
    collisionRadius: 11,
    type: 'guard',
  },
  colors: {
    wall: 0x5a5f6b, // fallbacks when the art sheets are missing
    floor: 0x2a2d34,
    outdoor: 0x1f2a22, // ground outside the building
    cover: 0x4b5a4e, // cars, bins and other outdoor cover
    // People: muted, but the player (steel blue) and guards (rust) still read apart under the grade.
    player: { chest: 0x5b8fa8, stomach: 0x4a7790, arm: 0x7aa5ba, leg: 0x2c4654, head: 0xc9ad8c },
    enemy: { chest: 0xa8544a, stomach: 0x8c453d, arm: 0xb9746b, leg: 0x4f2a26, head: 0xc2a483 },
    /** Enemy tiers, so you can tell who you are up against at a glance. */
    enemyTiers: {
      tweaker: { chest: 0x9c9a4e, stomach: 0x7f7d3e, arm: 0xc4a98e, leg: 0x4a4636, head: 0xc9ad8c }, // grubby vest, bare arms
      wage: { chest: 0x6b6f8a, stomach: 0x585b73, arm: 0x7c809c, leg: 0x2f3142, head: 0xc2a483 }, // grey security uniform
      grunt: { chest: 0xa8544a, stomach: 0x8c453d, arm: 0xb9746b, leg: 0x4f2a26, head: 0xc2a483 }, // rust fatigues
      merc: { chest: 0x3d4a3a, stomach: 0x323d30, arm: 0x4c5a48, leg: 0x1f251e, head: 0x2b2b2b }, // dark gear, helmet
      dog: { chest: 0x6b4a2f, stomach: 0x5e4029, arm: 0x6b4a2f, leg: 0x3e2a1a, head: 0x4a3320 }, // brown coat
    } as Record<string, { chest: number; stomach: number; arm: number; leg: number; head: number }>,
    wounded: 0xff2a2a,
    dead: 0x55433f,
    bullet: 0xfff3b0,
    enemyBullet: 0xffa060,
    blood: 0x9e1b1b,
    weapon: 0x222222,
    target: { chest: 0x8e44ad, stomach: 0x6f3589, arm: 0xa569bd, leg: 0x4a235a, head: 0xd6b48c }, // assassination target
    hostage: { chest: 0xd5d8dc, stomach: 0xb5b8bc, arm: 0xe5e7e9, leg: 0x7b7d7d, head: 0xe0c09a },
    civilian: { chest: 0x8fa36b, stomach: 0x748655, arm: 0xa9bb87, leg: 0x4d5a39, head: 0xe0c09a },
    equipment: 0x2c7a7b, // the thing to destroy
  },

  /** The look (ui/look.ts): how the art sheets are graded, the lighting and the screen filters. */
  look: {
    /** Applied once to the bright tile sheets when they load. */
    sheets: { saturation: 0.38, brightness: 0.8, contrast: 0.9 },
    /** Screen filters over the world (not the HUD). */
    grade: {
      saturation: 0.55, // 1 = untouched, 0 = black and white
      contrast: 1.12,
      brightness: 1.0,
      shadowTint: [0.9, 0.97, 1.06], // cold shadows
      highlightTint: [1.05, 1.0, 0.92], // warm, dirty highlights
      grain: 0.075, // film grain strength
      vignette: 0.45, // how dark the corners get
    },
    /** Hub and menus: same filters, gentler, colours kept for the UI. */
    menuGrade: { saturation: 0.9, contrast: 1.04, brightness: 1, grain: 0.05, vignette: 0.4 },
    /** Tints for the UI pieces (data/art.ts UI_PIECES): multiplied over their light grey. */
    ui: {
      button: 0x3a3e48, // menu buttons and panels at rest
      hover: 0x5d7f9c, // selected / hovered: a cold blue
      panel: 0x4a4e58, // section backgrounds (the panel piece is already a darker grey)
      card: 0x4a4e58, // contract cards: the header keeps a dark version of its colour
      cardHover: 0x535a68,
      chip: 0x4a4f5a, // small buttons
      chipOn: 0x5b87a8, // the main button in a row (the workbench)
      chipDone: 0x4f8a62, // bought, done
      chipWarn: 0x8f4f4f, // something is owed
      glass: 0x2b2e35, // mission banners
      bar: 0xb0b4bd, // bar fills: only slightly dimmed
    },
    lighting: {
      ambient: 0x555b68, // unlit rooms: the light map's base (multiplied over the world)
      outdoorAmbient: 0x5c6680, // moonlight in the yard
      lamp: 0xffe6bf, // ceiling lights
      streetLamp: 0xc8d4ff,
      lampRadius: 1.1, // x the room cell's half-diagonal
      lampIntensity: 0.75, // added over the ambient at the middle of a light
      streetLampRadius: 8, // tiles
      darkRoomChance: 0.35, // rooms whose lights are off (fixed by the building code)
      resolution: 0.5, // light map pixels per world pixel (it is blurred anyway)
      blur: 6, // px of softening on the shadows, at light map resolution
      playerGlow: 2.2, // tiles of faint light around you, so you can always see your feet
      playerGlowAlpha: 0.35,
      visionLight: 0.12, // your eyes adjusting: what you look at is a little brighter than the rest
      flashlight: { range: 9, fov: 0.7, alpha: 0.8 }, // tiles, radians
      muzzle: { radius: 4, alpha: 0.9, ms: 70 }, // tiles: a shot lights the room for a moment
      blast: { radius: 9, alpha: 1, ms: 350 },
      /** How lit a spot counts as for guards seeing you (0..1), see ai.dark. */
      seen: {
        indoor: 0.15, // a room with its lights off
        outdoor: 0.55, // moonlight
        lamp: 1.0, // under a light, fading to nothing at its edge
        flashlight: 1.0, // holding a lit flashlight
        shadowBelow: 0.4, // the HUD says you are in shadow below this
      },
    },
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
      // The whole torso is stomach; the chest (heart and lungs) is the smaller oval drawn over it.
      { id: 'stomach', kind: 'stomach', layer: 1, shape: { type: 'ellipse', x: 0, y: 0, rx: 7, ry: 11 } },
      { id: 'chest', kind: 'chest', layer: 1.5, shape: { type: 'ellipse', x: -1.5, y: 0, rx: 5, ry: 8 } },
      { id: 'armL', kind: 'arm', layer: 2, shape: { type: 'rect', x: 6, y: -8.5, w: 12, h: 4 } },
      { id: 'armR', kind: 'arm', layer: 2, shape: { type: 'rect', x: 6, y: 8.5, w: 12, h: 4 } },
      { id: 'head', kind: 'head', layer: 3, shape: { type: 'circle', x: 0.5, y: 0, r: 4.5 } },
    ],
    /** A dog, nose along +x: four legs, a long belly (stomach), the chest behind the head. */
    dogZones: [
      { id: 'legFL', kind: 'leg', layer: 0, shape: { type: 'rect', x: 7, y: -6, w: 4, h: 5 } },
      { id: 'legFR', kind: 'leg', layer: 0, shape: { type: 'rect', x: 7, y: 6, w: 4, h: 5 } },
      { id: 'legBL', kind: 'leg', layer: 0, shape: { type: 'rect', x: -9, y: -6, w: 4, h: 5 } },
      { id: 'legBR', kind: 'leg', layer: 0, shape: { type: 'rect', x: -9, y: 6, w: 4, h: 5 } },
      { id: 'tail', kind: 'leg', layer: 0, shape: { type: 'rect', x: -16, y: 0, w: 6, h: 2 } },
      { id: 'stomach', kind: 'stomach', layer: 1, shape: { type: 'ellipse', x: -3, y: 0, rx: 10, ry: 5.5 } },
      { id: 'chest', kind: 'chest', layer: 1.5, shape: { type: 'ellipse', x: 4, y: 0, rx: 4.5, ry: 5 } },
      { id: 'head', kind: 'head', layer: 3, shape: { type: 'circle', x: 11, y: 0, r: 4 } },
      { id: 'snout', kind: 'head', layer: 3, shape: { type: 'rect', x: 16, y: 0, w: 5, h: 3 } },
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
      swayPerPoint: 0.5, // aim sway x(1 + this) per wound point (a point per wound severity)
      spreadPerPoint: 0.12, // shot spread x(1 + this) per wound point
      dropChance: 0.3, // chance an arm hit knocks the weapon out of the hands
      maxPoints: 6,
    },
    leg: {
      lethal: false,
      speedMulPerPoint: 0.85, // max speed multiplied by this per wound point
      accelMulPerPoint: 0.78,
      stumbleRatePerPoint: 0.6, // stumbles per second per wound point
      stumbleImpulse: 140, // px/s sideways kick per stumble
      maxPoints: 6,
    },
    torso: { maxPoints: 3 }, // armor-stopped chest or stomach hits: bleeding, and you cannot sprint
    /** Gut shots: survivable for a while. Each one bleeds and slows you; this many kill. */
    stomach: { lethalHits: 3, speedMulPerHit: 0.9, bleedPerHit: 1 },
    swayFrequency: 1.6, // Hz-ish base frequency of the aim wobble
  },

  /** Guard behaviour. Per-type perception lives in data/enemies.ts. */
  ai: {
    closeSenseRadius: 34, // px, guards notice you this close even outside their cone
    awarenessNearBonus: 3, // awareness rate multiplier grows by up to this much as you get closer
    awarenessDecay: 0.2, // per second when not seeing you
    suspiciousThreshold: 0.3, // awareness at which a calm guard comes to look
    heightenedRateMul: 1.6, // awareness builds faster while suspicious or searching
    // Seeing in the dark (light comes from GameScene: lamps, moonlight, flashlights, muzzle flashes).
    // Pitch dark: guards see this share of their range and notice you this much slower.
    dark: { sightMin: 0.45, awarenessMin: 0.35 },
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
    fleeShoutEvery: 2.5, // s, a fleeing guard shouts the alarm this often
    fleeSpeedMul: 1.1, // fleeing guards run a little faster
    friendlyFireMargin: 6, // px beyond an ally's hit radius that blocks a guard's shot
    /** Fighting from cover (tactics.cover). */
    cover: {
      searchRadius: 200, // px around the guard to look for cover
      hideTime: [0.8, 1.8] as [number, number], // s behind cover between peeks
      peekTime: [1.2, 2.4] as [number, number], // s out in the open shooting
      giveUpAfter: 5, // s without seeing you before a dynamic guard leaves cover to push (others: 3x)
    },
    /** Slicing corners after losing sight of you (tactics.peek). */
    peek: {
      range: 260, // px from your last known position to start moving carefully
      speedMul: 0.55, // of run speed
      readyShare: 0.6, // share of their reaction time already done when you reappear in their aim
      readyCone: 0.5, // rad: facing within this of your last position counts as aimed
    },
    /** Squads clearing rooms together (tactics.squad). */
    squad: {
      radius: 360, // px: squad guards this close work as one team
      boundTime: 1.6, // s each half of the squad moves before the other half goes
      spread: 50, // px between stack members' goals
    },
    shareRadius: 420, // px: tactics.shareIntel passes your position this far (radios)
  },

  /** Procedural buildings: a grid of cells, merged into rooms filled from data/prefabs.ts. */
  building: {
    cellW: 12, // tiles per cell including one shared wall line
    cellH: 10,
    cols: [3, 5], // min, max cells across
    rows: [2, 4], // min, max cells down
    shapeWeights: { '1x1': 6, '2x1': 2, '1x2': 2, '2x2': 1 }, // how often each room size is tried
    extraDoorChance: 0.3, // chance each extra adjacency gets a door, making loops
    doorMargin: 2, // tiles kept clear of wall corners when placing a door
    outdoorMargin: 6, // tiles of outdoor ground around the building on every side
    entrances: [2, 3], // min, max doors into the building from outside
    /**
     * Entrances go only in outside rooms at least this fraction of the way (in rooms walked)
     * from the objective room to the room furthest from it, so the way in is across the map.
     */
    entranceMinDepth: 0.6,
    outdoorCover: [8, 16], // min, max pieces of cover (cars, bins) outside
    coverClearance: 2, // free tiles always left between cover and the building, so there is a path round it
    sizes: { small: 6, medium: 12 }, // cells: up to 6 is a Small building, up to 12 Medium, else Large
    dogSpawnClear: 14, // tiles: guard dogs in the yard start at least this far from where you come in
    hideSpotChance: 0.5, // chance each room gets a closet (somewhere to stash a body), against a wall
    /** What is around the building (data/buildingTypes.ts, site). Sizes in tiles. */
    site: {
      roadWidth: 4, // a two-lane road (the art is four tiles across)
      highwayWidth: 5, // the bridge: a water edge, then four tiles of rail and lanes
      water: 2, // water all round a highway site (the highway runs through it)
      stationWidth: 8, // the fuel bay stamp, road included (19 tall)
      stationHeight: 19,
      lotDepth: 6, // a parking lot between the road and the building
      forecourt: 6, // paved ground between a highway and the building, with the pumps
      roadCars: [0, 3], // abandoned cars on the road
      parkedChance: 0.6, // each bay in the lot holds a car
    },
  },

  /**
   * Per seed difficulty tag. Guards are placed per room; the objective room always gets one.
   * maxGuards caps the count so a big building does not turn a Medium job into a massacre
   * (the Extra guards modifier is applied on top of the cap).
   */
  difficulty: {
    // tiers: how often each enemy tier (data/enemyTiers.ts) turns up.
    RKE: { guardsPerRoom: 0.4, patrolChance: 0.2, minGuards: 1, maxGuards: 4, payMul: 0.6, tiers: { tweaker: 8, wage: 2 } },
    ESY: { guardsPerRoom: 0.6, patrolChance: 0.25, minGuards: 2, maxGuards: 6, payMul: 0.75, tiers: { tweaker: 4, wage: 6 } },
    MDM: { guardsPerRoom: 0.9, patrolChance: 0.35, minGuards: 3, maxGuards: 10, payMul: 1.0, tiers: { tweaker: 1, wage: 6, grunt: 3 } },
    HRD: { guardsPerRoom: 1.25, patrolChance: 0.45, minGuards: 5, maxGuards: 15, payMul: 1.35, tiers: { wage: 3, grunt: 6, merc: 1 } },
    VTR: { guardsPerRoom: 1.6, patrolChance: 0.5, minGuards: 7, maxGuards: 21, payMul: 1.6, tiers: { grunt: 6, merc: 4 } },
    PSB: { guardsPerRoom: 2.2, patrolChance: 0.55, minGuards: 9, maxGuards: 30, payMul: 1.9, tiers: { grunt: 3, merc: 7 } },
  },

  doors: {
    interactRadius: 44, // px from door centre for E to work
    guardOpenRadius: 30, // px, a moving guard opens a closed door this close
    blockedRadius: 20, // px, a door will not close on someone standing in it
  },

  /** Enemy morale (logic/morale.ts). Morale runs 0..100; a guard breaks below the breaking point. */
  morale: {
    base: 60,
    spread: 15, // starting morale is base +- spread
    allyDeathSeen: 25, // seeing an ally killed (within witnessRange, in sight)
    wounded: 15, // hit in a limb
    blocked: 5, // shot but the armor held
    disarmed: 25,
    knockedDown: 20,
    alonePerSecond: 6, // while alert, seeing you, with no living ally within aloneRadius
    aloneRadius: 8, // tiles
    witnessRange: 9, // tiles
    threshold: 30, // breaking point at a neutral reputation
    thresholdPerScale: 0.25, // a stronger reputation either way breaks them sooner
    surrenderBase: 0.5, // chance to surrender (vs flee) at a neutral reputation
    surrenderPerScale: 1 / 150, // per point towards Professionalism
    minChance: 0.1,
    maxChance: 0.9,
    tieSeconds: 1.5, // hold E to tie up a surrendered or knocked-down enemy
  },

  /** Bodies and evidence (logic/evidence.ts): guards who find a fallen colleague. */
  evidence: {
    range: 10, // tiles: furthest a guard notices a body (it still has to be in sight)
    wakeRadius: 1.2, // tiles: a guard this close to a sleeping colleague shakes them awake
    wakeSeconds: 2, // s of shaking to wake them
    sleepAfter: 6, // s: knocked down for longer than this counts as asleep (tasers, darts)
    dragSeconds: 0.4, // hold E on a body this long to start dragging it
    dragGap: 20, // px the body trails behind you
    dragSwing: 6, // per s: how fast the body swings round behind you as you walk
    dragSpeedMul: 0.55, // your speed while dragging (no sprinting)
    stashSeconds: 1, // hold E at a hiding spot to stash the body
    stashRadius: 30, // px from a hiding spot's centre
  },

  /** The Fear (-100) to Professionalism (+100) scale: how much each act moves it after a mission. */
  morality: {
    combatantKill: -4,
    civilianKill: -15, // weighted more heavily
    executed: -10, // killing someone who had surrendered or was tied up
    nonLethal: 5,
    surrender: 6,
    cleanSuccess: 5, // job done without killing anyone
    min: -100,
    max: 100,
  },

  /** Guard dogs (data/enemies.ts dog, logic/dog.ts): bites, barking, and how many a site keeps. */
  dogs: {
    collisionRadius: 9,
    stomachHits: 2, // gut shots that kill a dog
    // Where a bite lands on you (relative weights): mostly arms and legs.
    biteZones: { leg: 5, arm: 4, stomach: 1.2, chest: 0.4 } as Partial<Record<'leg' | 'arm' | 'stomach' | 'chest', number>>,
    biteVelocity: 170, // armor that takes off at least this much stops a bite: any piece does (and wears down)
    biteSeverity: 2,
    biteBleed: 1.5,
    barkEvery: 2.2, // s between barks while it hunts you
    barkRadius: 9, // tiles: guards hear the barking and come to look
  },

  /** Civilians (logic/civilian.ts). Placed from the seed code, so the layout stays the same. */
  civilians: {
    chance: 0.5, // chance a building has any
    count: [2, 5] as [number, number],
    walkSpeed: 55,
    fleeSpeed: 150,
    wanderRadius: 90, // px
    wanderPause: [1.5, 5] as [number, number],
    screamEvery: 2, // s
    screamRadius: 7, // tiles: guards hear a fleeing civilian's scream
    witnessRange: 9, // tiles: seeing a body frightens them
    cowerBase: 0.5,
    cowerPerScale: 1 / 150,
    minChance: 0.1,
    maxChance: 0.9,
    waypointReach: 6,
  },

  /** Faction reputation (data/factions.ts, logic/factions.ts). Reputation runs -100 .. +100. */
  factions: {
    min: -100,
    max: 100,
    jobDone: 8, // the client likes a job done
    jobFailed: -4,
    targetHit: -7, // the target does not
    targetFailed: -2,
    moralityWeight: 0.4, // per point of Fear / Professionalism shift, for factions that care
    payPerRep: 1 / 250, // +-40% pay at the extremes
    refuseBelow: -30, // no work from them below this
    weightPerRep: 0.02, // liked factions offer work more often
    minWeight: 0.15,
    rivalAbove: 35, // a faction this fond of you makes its rivals post jobs against it
    rivalChance: 0.6,
    rivalPayBonus: 0.3,
    hitBelow: -45, // a faction this hostile may send someone to your door
    hitChance: 0.25, // per night
    hitCash: [60, 220] as [number, number],
    hitWounds: [1, 2] as [number, number],
  },

  /** The loan shark: fast cash with brutal terms, and his own jobs on the board while you owe. */
  loan: {
    amounts: [300, 700, 1500],
    interest: 0.4, // you owe 40% more than you borrow
    dueDays: 5,
    lateInterest: 0.15, // per day late
    maxLateDays: 3, // then his men come for you (the run ends)
    sharkFeeToDebt: 0.8, // shark jobs pay this share straight off the debt
  },

  /** Safety nets and other end-of-mission rules. */
  safety: {
    revivePrice: 900, // single use: you get back up once instead of dying
    reviveDowned: 2.5, // s on the floor before you get up
    abortShare: 0.25, // aborting at the exit pays this share of the fee
    abortSeconds: 2, // hold E on the extraction pad to abort
  },

  /** Sound (ui/sfx.ts; per-sound volumes in data/sounds.ts). */
  sound: {
    volume: 0.35,
    /** Heartbeat: wound score = stomach hits x stomach + torso points x torso + limb points x limb. */
    heartbeat: { stomach: 2, torso: 1, limb: 0.5, slowAt: 2, fastAt: 4 },
  },

  /** Contract modifiers (seed parameters, data/missionTags.ts): pay bonus and effects. */
  modifiers: {
    pay: { BLKT: 0.2, RAIN: 0.1, XGRD: 0.25, TIME: 0.2 } as Record<string, number>,
    /** Chance a contract has at least 1, 2, 3 modifiers; rises with the day. */
    chance: [0.3, 0.12, 0.04],
    chancePerDay: 0.015, // added to each of the above per day
    extraGuards: { mul: 1.5, add: 1 },
    blackout: {
      darkness: 0.9, // how dark the screen is outside your light
      lightRadius: 3.5, // tiles you can see around you without a flashlight
      sightMul: 0.2, // outside their flashlight beam, guards see this much less far
      guardFlashlight: { fov: 40, range: 9 }, // degrees, tiles: every guard carries one
      flashlightSpot: 8, // tiles: guards spot you this far if your flashlight is on
      flashlightReach: 9, // tiles you see along your flashlight
      noNightSightSpread: 0.25, // spread penalty in the dark without night sights or a light
      ambientLight: 0.6, // how lit you count as in a blackout, away from any light (guards' range is cut by sightMul too)
    },
    rain: { footstepMul: 1.5 },
    time: { base: 100, perRoom: 12 }, // seconds
  },

  /** Heat: how much attention you have drawn. Rises with mess, falls by the day. */
  heat: {
    perKill: 3,
    perCivilianKill: 12,
    alarm: 8, // a guard went alert
    perLoudShot: 0.3, // per shot heard over loudShotTiles
    loudShotTiles: 8,
    maxPerMission: 35,
    decayPerDay: 8,
    tierAt: [40, 75], // heat above each adds a difficulty tier to the board
    securityRefuseAt: 45, // security firms stop offering work above this
    max: 100,
  },

  /** Upgrade tuning (data/upgrades.ts). */
  upgrades: {
    silentMul: 0.4, // footstep noise
    kick: { range: 1.6, knockdown: 2.5, noise: 7 }, // tiles, s, tiles
    decoy: { charges: 2, delay: 1, noise: 8, maxRange: 10 }, // -, s, tiles, tiles
    pulse: { duration: 3, cooldown: 25, radius: 14 }, // s, s, tiles
    quickMul: 0.7, // reload and ready time
    slowmo: { duration: 3, cooldown: 35, scale: 0.35 },
    steadyMul: 0.5, // arm wound sway
  },

  /** A run: one contract per day, rent every few days. */
  run: {
    startingCash: 500,
    rentEvery: 3, // days; rent is due at the end of day 3, 6, 9, ...
    rentBase: 800, // first rent
    rentGrowth: 1.35, // each rent is this much bigger than the last
    boardSize: 3, // contracts offered each day
    /**
     * Difficulty tier rises every `tierDays` days. The board offers the tier below, the tier and
     * the tier above (0 = RKE, 1 = ESY ... 5 = PSB), so there is always a safer and a riskier choice.
     */
    tierDays: 3,
    startTier: 1,
    /**
     * Hard limits on the board in the early days, whatever heat or the loan shark would add.
     * Each applies from its day until the next. maxGuards rerolls the building until it fits.
     */
    dayCaps: [
      { fromDay: 1, maxDifficulty: 'MDM', maxModifiers: 0, maxGuards: 7, noKinds: ['wipeout'] },
      { fromDay: 2, maxDifficulty: 'MDM', maxModifiers: 1, maxGuards: 9, noKinds: ['wipeout'] },
      { fromDay: 4, maxDifficulty: 'HRD', maxModifiers: 1, maxGuards: 13 },
      { fromDay: 7, maxDifficulty: 'VTR', maxModifiers: 2, maxGuards: 18 },
      { fromDay: 10, maxDifficulty: 'PSB', maxModifiers: 3 },
    ] as const,
    logLength: 6, // recent events shown in the hub
    upkeep: 45, // living costs every evening
    upkeepPerWound: 8, // painkillers per untreated wound point, per day
  },

  /** Mission objectives (see data/objectives.ts). */
  mission: {
    briefingMs: 4000, // how long the mission brief stays on screen
    interactRadius: 36, // px to plant a charge or untie a hostage
    plantSeconds: 2, // hold E this long to plant a charge
    untieSeconds: 1.5, // hold E this long to untie the hostage
    bugSeconds: 3, // hold E this long to plant a bug
    fuseSeconds: 6, // from planting to the blast
    blastRadius: 96, // px, anyone in the open within this dies, you included
    blastNoiseRadius: 1100, // px, every guard in this radius hears it
    hostage: { followDistance: 44, speed: 175, repathDistance: 32, extractRadius: 110 },
  },

  exit: {
    color: 0x2ecc71,
  },

  pathfinding: {
    clearance: 12, // px, body radius used when smoothing paths
  },

  noise: {
    debugDisplayMs: 800, // how long a noise ring stays on the debug overlay
  },

  /** How guns handle in play. Weapon stats themselves come from data/weaponParts.ts. */
  /**
   * Damage. A hit does power x velocity / 100 damage, using the speed left after armor slowed it.
   * Head, chest and stomach hits need lethalDamage to count; under it the armor held (a bruise).
   * Every bare-skin hit from a real round clears lethalDamage, so unarmored head and chest hits kill.
   */
  ballistics: {
    lethalDamage: 100,
    woundSteps: [200, 380], // limb hit damage: under the first is severity 1, under the second 2, else 3
    minLimbDamage: 40, // an armored limb hit under this is stopped with no wound
    /** Muzzle velocity v(L) ~ 1 - exp(-L / k): most of the speed comes in the first few inches. */
    barrelK: { rifle: 6, pistol: 2, shotgun: 3 },
    bayonetVelocity: 400, // armor that takes off at least this much (tier 2 and up) stops a stab
  },

  firearms: {
    recovery: 8, // degrees of recoil bloom recovered per second at 100% handling
    maxBloom: 14, // degrees
    aimedSpreadMul: 0.55, // spread multiplier once the aim has settled (right mouse)
    aimLook: 0.45, // camera look-ahead while aiming, before optic zoom
    laserSeen: 6, // tiles: guards this close to your laser dot notice it
    knockdown: 4, // s a less-lethal head, chest or stomach hit keeps someone down
    tranq: { delay: 3, sleep: 90 }, // s from a dart to sleep; s asleep
    weightFreeKg: 4.5, // the weight of both guns you carry above this slows you (a rifle and a pistol is about 4.6 kg)
    weightPerKg: 0.02, // move speed lost per kg over
    bayonet: { range: 40, cone: 1.2, cooldown: 0.8 }, // px, rad, s
    singleMapRounds: 300, // rounds per gun when playing a single map
    impactNoise: 4.5, // tiles: noise where a bullet hits a wall (lets you lure guards)
  },

  /** Gadgets (data/gadgets.ts), used with G. Distances in tiles, times in seconds. */
  gadgets: {
    throwSpeed: 12, // tiles/s a thrown grenade flies
    frag: { range: 9, fuse: 1.8, lethalRadius: 2.2, woundRadius: 3.8, noise: 30 },
    flash: { range: 9, fuse: 1.4, radius: 5, stun: 5, noise: 16, blindRadius: 4, blindSeconds: 1.5 },
    taser: { range: 4.5, down: 10, charges: 3, cooldown: 1, noise: 2 },
    medkit: { seconds: 3, heals: 3 },
    singleMap: 'taser', // what you carry when playing a single map
  },

  /** The workbench (weapon maker) in the hub. */
  shop: {
    sellShare: 0.4, // parts and armor sell back for this share of the price
    repackShare: 0.3, // repacking a worn suppressor
    startingAmmo: { '9mm:fmj': 100 } as Record<string, number>, // a new run carries only the 9mm pistol
    /** The secondary weapon slot, bought at the workbench: it comes with a second 9mm pistol. */
    secondarySlot: { price: 500 },
  },

  bullets: {
    maxRange: 1400, // px fallback range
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

  /** Local co-op: two players on one screen. */
  coop: {
    bleedOutSeconds: 20, // a downed player dies after this long without help
    reviveSeconds: 3, // a teammate holds use this long to get them up
    reviveRadius: 1.6, // tiles
    leash: { x: 720, y: 330 }, // px: furthest apart two players may get, so both stay on screen
    /** Body colours for player 2 (player 1 keeps colors.player). */
    palette2: { chest: 0xb08a3e, stomach: 0x94732f, arm: 0xc9a25a, leg: 0x4f4026, head: 0xc9ad8c },
    /** Online co-op: players 3 and 4. */
    palette3: { chest: 0x5e8f4a, stomach: 0x4c773b, arm: 0x76a862, leg: 0x34452c, head: 0xc9ad8c },
    palette4: { chest: 0x8a4f8f, stomach: 0x733f77, arm: 0xa569aa, leg: 0x45304a, head: 0xc9ad8c },
    marks: [0xffffff, 0xffb74d, 0x9ccc65, 0xce93d8], // crosshair and map dot per player
    hudColors: ['#7fd3ff', '#ffb74d', '#9ccc65', '#ce93d8'], // player labels
    /** Contracts for two: more and tougher guards, more pay (see logic/coop.ts). */
    scaling: { guardsPerPlayer: 0.5, tierUpPerPlayer: 0.3, payPerPlayer: 0.6 },
    deathMedicalBill: 400, // a co-op run: bleeding out while your partner finishes the job
    upkeepShare: 0.6, // the partner's living costs, as a share of run.upkeep (you share a flat)
  },

  /** Gamepads (standard mapping). Button layout lives in ui/controls.ts. */
  input: {
    stickDeadzone: 0.2, // radial, 0..1: smaller pushes count as centred
    triggerThreshold: 0.35, // 0..1: how far a trigger is pulled before it counts as pressed
    padAimDistance: 150, // px: how far ahead of you the stick puts the crosshair
    padAimDistanceAiming: 260, // px: further out while aiming down sights
    menuRepeatDelay: 0.4, // s: holding a direction in a menu repeats after this...
    menuRepeatEvery: 0.12, // s: ...and then this often
  },

  /** The firing range (menu): build and test weapons for free. Layout in data/range.ts. */
  range: {
    rounds: 999, // reserve per gun, topped up as you shoot
    respawn: 1.5, // s before a dead or downed target stands back up
    moverSpeed: 2.5, // tiles/s for the moving target
    hitLog: 5, // recent hits listed in the HUD
  },

  /** Saved weapon presets: kept in the browser across runs. */
  presets: {
    max: 40,
  },

  /** The walkable places between missions: your flat (survival) and Redwell (extraction). */
  place: {
    reach: 28, // px from a station's edge that you can use it from
    speed: 165, // px/s walking around at home (no sprinting, no aiming)
    hudTop: 64, // px of screen kept above the map for the status bar
    hudBottom: 34, // px below it for the key hints
    flat: {
      floor: ['c:44', 'c:44', 'c:43'] as `${'d' | 'c'}:${number}`[],
      wall: ['c:37', 'c:38'] as `${'d' | 'c'}:${number}`[],
      furniture: ['d:216', 'd:217', 'd:218'] as `${'d' | 'c'}:${number}`[],
    },
    town: {
      wall: ['c:37', 'c:38'] as `${'d' | 'c'}:${number}`[],
      scenery: ['c:109', 'c:118'] as `${'d' | 'c'}:${number}`[],
      sand: 0xfff2b0, // tint over the sand
    },
  },

  /**
   * Desert extraction mode (EXTRACTION.md). Content (loot, POIs, chunks, factions) lives in
   * data/extraction/; every tunable number is here.
   */
  extraction: {
    // ---- the run: no rent (dying a lot must never cost the run), so cash goes on gear
    startingCash: 600,
    debtGarnish: 0.5, // share of each sale that goes to a clinic debt until it is paid
    // ---- death and the clinic
    billBase: 250,
    billPerWoundedZone: 75,
    billKitPercent: 0.1, // of the value of the kit and loot lost
    billKitCap: 500,
    billMax: 1200,
    charityCashBelow: 100, // cash under this when the bill comes: waived, a lingering wound instead
    charityWoundDays: 2,
    woundPrices: { arm: 60, leg: 80, torso: 120, stomach: 180 } as Record<string, number>, // per wound point
    // ---- trading
    traderBuyRate: 0.7, // of an item's value
    traderBuyPerLevel: 0.02, // added per trader level above 1 (70% .. 78%)
    traderSellMarkup: 1.2, // the trader sells at this times the value
    fenceBuyRate: 1.0, // contraband only
    fenceGap: [2, 3] as [number, number], // days between the fence's visits
    smugglerBuyRate: 0.5, // the Smuggler Camp stall, cash banked on the spot
    reputationAt: 70, // Professionalism or Fear at or past this changes prices
    profTraderBonus: 0.05,
    fearFenceBonus: 0.1,
    fearClinicMul: 1.1,
    traderLevels: [0, 3000, 8000, 16000, 30000], // total sold to reach levels 1..5
    // ---- inventory and upgrades
    stashSlots: 12,
    stashUpgrades: [
      { add: 8, price: 300 },
      { add: 8, price: 600 },
      { add: 8, price: 1200 },
    ],
    backpackSlots: 8,
    backpackUpgrades: [
      { add: 2, price: 250 },
      { add: 3, price: 500 },
      { add: 3, price: 900 },
    ],
    canteenSips: 3,
    canteenUpgrades: [
      { add: 1, price: 200 },
      { add: 1, price: 200 },
    ],
    freeSlots: 6, // backpack slots carried without slowing you
    slotSpeedPenalty: 0.02, // speed lost per slot carried beyond freeSlots
    fastPickupPrice: 150,
    insurance: { level: 3, maxItems: 2, premium: 0.25 },
    loanerRounds: 30, // the clinic's loaner pistol: two magazines and a spare
    // ---- raids
    raid: {
      grid: 9, // chunks across (576 tiles): only the chunks around you are built at a time
      smallGrid: 5, // for the first raids
      smallRaids: 3, // raids on the small map with only tier 1 POIs
      chunkTiles: 64, // tiles per chunk side
      /** Streaming: chunks this many steps from yours are built; past unloadChunks they are released. */
      loadChunks: 1,
      unloadChunks: 2,
      minutes: 20, // the raid closes
      calmSeconds: 30, // no enemies near the drop for this long
      callSeconds: 5, // hold E in the zone to call the pickup
      pickupSeconds: 30,
      fastPickupSeconds: 10,
      zoneTiles: 10, // the extraction zone is this square at the centre
      poiCount: [6, 8] as [number, number],
      maxHighTierInRing1: 1, // tier 3 or 4 POIs that may land next to the drop
      reachRerolls: 30, // layouts tried before giving up on a seed
      activeChunks: 1, // enemies further than this many chunks away are frozen
      maxActive: 30,
      flareRadius: 70, // tiles: squads this close come to a called pickup
      searchSeconds: 1.2, // hold E on a container
      interactTiles: 1.4,
    },
    /** Danger by ring (0 = the drop zone). Patrols per chunk and who they are. */
    rings: [
      { danger: 'none', patrols: [0, 0], factions: {} },
      { danger: 'low', patrols: [0, 1], factions: { scavengers: 1 } },
      { danger: 'medium', patrols: [1, 2], factions: { raiders: 2, scavengers: 1 } },
      { danger: 'high', patrols: [1, 2], factions: { raiders: 5, warlord: 1 } },
    ] as { danger: string; patrols: [number, number]; factions: Record<string, number> }[],
    patrolSize: [2, 3] as [number, number],
    /**
     * Outposts: a shack or two with crates and a few guards, the main loot out in the open.
     * Chance per ordinary chunk by ring, crates per outpost, guards by ring.
     */
    outposts: {
      chance: [0, 0.45, 0.55, 0.6, 0.65],
      crates: [2, 3] as [number, number],
      guards: [[0, 0], [0, 1], [1, 2], [1, 3], [2, 3]] as [number, number][],
    },
    /** The raid's look: warm sand, no city light map, a grade per time of day. */
    look: {
      /** The desert sheet for raids keeps its colour (the city sheets are drained for the base game). */
      sheet: { saturation: 1.15, contrast: 1.0, brightness: 1.0 },
      ground: ['d:64', 'd:64', 'd:64', 'd:65'] as `${'d' | 'c'}:${number}`[], // the pack's light sand
      sand: { dawn: 0xfff2b0, midday: 0xfff7b8, dusk: 0xffd98a, night: 0x9aa6c8 } as Record<string, number>,
      grade: { saturation: 0.95, contrast: 1.06, brightness: 1.08, shadowTint: [1.0, 0.97, 0.92], highlightTint: [1.06, 1.0, 0.88], grain: 0.05, vignette: 0.35 },
      nightGrade: { saturation: 0.6, contrast: 1.1, brightness: 1.0, shadowTint: [0.9, 0.95, 1.08], highlightTint: [1.0, 1.0, 1.0], grain: 0.07, vignette: 0.45 },
    },
    reinforcements: {
      waves: [3, 5, 6], // squad size for the 1st, 2nd and 3rd wave
      loudShots: 12, // this many loud shots also calls a wave
      cooldown: 60, // s between waves
    },
    // ---- hazards
    heat: {
      walk: 0.5, // per second
      sprint: 1.0,
      sprintScorching: 2.0, // sprinting at midday in scorching weather
      still: 0.15,
      shade: -2,
      sip: 25,
      max: 100,
      tiredAt: 50, // sprinting gives less speed
      tiredSprintMul: 0.5, // share of the sprint bonus left
      swayAt: 75,
      swayMul: 1.3,
      strokeAt: 100,
      strokeSpeedMul: 0.7,
      strokeClearAt: 85, // heatstroke ends when you cool below this
      armorMul: [1, 1.15, 1.4, 1.8, 2.3], // by the heaviest armor tier worn
    },
    time: {
      dawn: { heat: 0.6, sight: 1.0 },
      midday: { heat: 1.5, sight: 1.2 },
      dusk: { heat: 0.6, sight: 0.75 },
      night: { heat: 0.3, sight: 1.0 }, // night uses the blackout rules: flashlights matter
    } as Record<string, { heat: number; sight: number }>,
    /**
     * Raids are out in the open: you see all round you, as far as the air allows. Visibility in
     * tiles by weather (the screen is about 30 x 17 tiles), times the time of day; dust gusts and
     * storms cut it further, and guards see less in the same proportion.
     */
    visibility: {
      clear: 40, // past the edge of the screen
      weather: { clear: 40, hot: 32, scorching: 22, windy: 15, dusty: 10 } as Record<string, number>,
      time: { dawn: 0.85, midday: 1, dusk: 0.7, night: 1 } as Record<string, number>,
      storm: 6,
      gusts: { every: [25, 60] as [number, number], last: [8, 16] as [number, number], mul: 0.4, ramp: 3 },
      gustWeather: ['windy', 'dusty', 'scorching'],
      haze: 0xd8b878, // the colour of the dust past what you can see
      hazeMax: 0.9, // its opacity at the edge
      guardMin: 0.3, // guards keep at least this share of their sight
    },
    storm: {
      fromMinute: 10,
      toMinute: 14,
      warning: 60, // s of warning before it hits
      closeAfter: 180, // s after onset the pickup is cancelled
      sightMul: 0.5,
      noiseMul: 0.5,
      spreadMul: 1.35,
    },
    rumors: { scout: 100, patrol: 200, storm: 75, boss: 250 } as Record<string, number>,
    /**
     * The balance harness (scripts/extraction-harness.ts): bots play raids in the abstract. Death
     * risk per POI visit for a careful player in starter kit (the design's risk column), cut by
     * armor and a good gun, raised by untreated wounds and by greed (each POI past the second).
     */
    harness: {
      risk: { oasis: 0.015, wells: 0.025, camp: 0.04, convoy: 0.05, marrow: 0.09, radar: 0.12, mine: 0.16, airfield: 0.24 } as Record<string, number>,
      travelRisk: 0.01, // per POI visited: getting there and back
      armorCut: 0.13, // risk cut per armor tier on the chest (and half that on the head)
      gunCut: 0.2, // risk cut with a rifle that has had real money spent on it
      woundRisk: 0.25, // risk added per untreated wound point (multiplier)
      greedRisk: 0.5, // risk multiplier added per POI beyond the second
      woundChance: 0.35, // chance a survived POI visit leaves a wound point
      lootShare: 0.85, // share of a POI's containers a bot actually gets to
      wildCrates: 2, // outpost crates looted per chunk crossed on the way to a POI
      recklessMul: 2.5, // the risk table is for careful play; charging in loud multiplies it
      reserve: 400, // cash a careful bot keeps back when shopping
      cushion: 800, // a careful bot takes on two POIs a raid once it has this much
    },
    // ---- co-op (rules only until the multiplayer server exists)
    coop: {
      enemiesPerPlayer: 0.15,
      lootPerPlayer: 0.1,
      bagSeconds: 90,
      downedSeconds: 20,
    },
  },
  /** Accounts on the game server (server/accounts.ts) and saves synced to them (src/ui/account.ts). */
  accounts: {
    port: 8787, // the server listens here; Vite proxies /api to it in dev
    nameMin: 3,
    nameMax: 20,
    passwordMin: 8,
    passwordMax: 200,
    /** An account with no login or other use for this many days is deleted by the daily sweep. */
    inactiveDays: 180,
    /** A login stays valid this many days after it was last used. */
    sessionDays: 30,
    sweepHours: 24, // how often the server looks for old accounts and sessions
    maxSaveBytes: 1_000_000, // largest save one account may store
    /** Failed logins or sign-ups allowed per address in the window, then that address waits. */
    failLimit: 10,
    failWindowMinutes: 10,
    pushDelayMs: 2000, // wait this long after a change before uploading, so bursts of saves send once
  },

  /**
   * Online co-op (MULTIPLAYER.md). For now the host's browser runs the mission and the server
   * relays: guests send their inputs, the host sends snapshots back (server/rooms.ts, src/net/).
   */
  net: {
    protocolVersion: 1, // bump when messages change; older clients are refused with a message
    path: '/ws', // the WebSocket address on the game server
    maxRooms: 50,
    maxPlayersPerRoom: 4,
    maxConnectionsPerAddress: 8,
    maxMessageBytes: 256 * 1024,
    maxMessagesPerSecond: 240, // per connection; past this, messages are dropped and counted
    maxBadMessages: 50, // malformed messages from one connection before it is closed
    nameMax: 16,
    codeLength: 4, // room codes: letters with no O or I
    pingEverySeconds: 3,
    timeoutSeconds: 10, // silent this long: marked disconnected
    reconnectGraceSeconds: 60, // a dropped player can come back to their room within this
    emptyRoomCloseSeconds: 60,
    snapshotHz: 20, // host -> guests
    inputHz: 30, // guest -> host
    interpDelayMs: 100, // guests draw the world this far in the past, between two snapshots
  },
} as const;

export type ZoneKind = 'head' | 'chest' | 'stomach' | 'arm' | 'leg';
/** Armor worn on the chest also covers the stomach. */
export const armorZone = (kind: ZoneKind): Exclude<ZoneKind, 'stomach'> => (kind === 'stomach' ? 'chest' : kind);
