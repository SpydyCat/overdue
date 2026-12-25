// All tunable numbers live here.
export const CONFIG = {
  view: {
    // The layout size in view px. The canvas is drawn at the screen's resolution (ui/resolution.ts).
    width: 960,
    height: 540,
    maxScale: 3, // at most this many screen pixels per view px (a 4K screen draws at 3)
    softwareScale: 1, // ... and this many when the browser draws without the graphics card
    minFps: 15, // below this many frames a second the game slows down rather than jumping ahead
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
    itemReach: 42, // px from the middle of the desk what you came for lies on (it is solid) to take it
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
    fog: 0.3, // how dark what you cannot see is (the light map darkens it further)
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
    /** Specialists (data/specialists.ts) wear their own colours over their tier's. */
    enemyRoles: {
      shield: { chest: 0x2c3a56, stomach: 0x243049, arm: 0x34466a, leg: 0x1b2333, head: 0x1f2633 }, // navy riot gear, helmet
      heavy: { chest: 0x4d5136, stomach: 0x41442d, arm: 0x5a5e40, leg: 0x2c2e1f, head: 0x33352a }, // olive plate, full helmet
      marksman: { chest: 0x7a7350, stomach: 0x666042, arm: 0x8a8360, leg: 0x3f3b29, head: 0x5f5a3e }, // khaki, boonie hat
    } as Record<string, { chest: number; stomach: number; arm: number; leg: number; head: number }>,
    riotShield: 0xc4d6e6, // the shield's face
    riotShieldEdge: 0x3c4a58,
    laser: 0xff3030,
    camera: 0x30343a,
    cameraCone: 0x6fb7ff, // a camera's sight cone while it is watching
    cameraAlarm: 0xff4040,
    cameraConsole: 0x2f5f8f,
    keycard: 0x6fe0ff,
    padlock: 0xffd34d, // on a locked door
    securityDoor: 0xd84a3a, // the plate on a security door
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
    /**
     * The cel-shaded art (src/art3d): models rendered by three.js from straight above when the game
     * starts, in muted colours (art3d/tone.ts), with black ink lines. Strong colour is kept for the
     * accents (blood, screens, lasers).
     */
    toon: {
      ss: 4, // samples per game px each way on the art sheets (the ink is worked out at this size)
      liveSS: 2, // samples per screen pixel each way in the live 3D view, drawn every frame (1 to 4)
      softwareSS: 1, // ... when the browser draws without the graphics card
      liveSamples: 10e6, // ...fewer if a layer would take more samples than this (very big screens)
      liveDetail: 1, // how finely round shapes are cut in the live view (1 = as on the art sheets)
      softwareDetail: 0.5, // ... for the building and furniture, when the browser draws without the graphics card
      line: 0.9, // outline width, game px
      lineMin: 1.25, // ...but at least this many screen pixels (the shared camera zoomed out)
      zRange: 128, // px of height the ink pass can tell apart
      bands: [0.8, 0.4], // how square-on to the light a surface must be for the bright and middle tone
      tones: [1, 0.74, 0.5], // bright, middle, dark: multiplied by the surface's tone
      ink: 0x0b0b0b, // outlines
      step: 2.5, // px: a surface this much above its neighbour gets a line round it
      seam: 0.62, // seams between parts at the same height: the surface darkened this much
    },
    /**
     * The shadows walls and furniture cast (render3d/shadow.ts): px across and down for each px of
     * height, up to `height`; how dark; and the most pixels the picture of them may be across
     * (fewer when the browser draws without the graphics card).
     */
    shadow: { x: 0.17, y: 0.24, height: 38, alpha: 0.4, maxSize: 2048, softwareMaxSize: 1024 },
    /**
     * Levels are drawn in grey: every surface, person and thing, the art sheets and the lighting. Only
     * effects and accents keep their colour: blood, the light in the players' eyes, screens and LEDs,
     * muzzle flashes and blasts, lasers, and markers you play by (the keycard, a security door's plate,
     * padlocks, the extraction pad, camera cones). For the muted colour (art3d/tone.ts) instead, set this
     * false and the grade's saturation back up (it was 0.85).
     */
    levelGrey: true,
    /** Screen filters over the world (not the HUD): black and white, the accents kept whole. */
    grade: {
      saturation: 0, // 1 = untouched, 0 = black and white (the level is grey already: levelGrey)
      accent: 1, // colour that is there stays (blood, screens, lasers, the players' eyes)
      accentBand: [0.12, 0.3], // saturation where colour starts to stay, and is all kept: low, as only accents have any
      contrast: 1.04,
      brightness: 1.04,
      grain: 0, // film grain strength (it flickered and read as a horror film)
      vignette: 0.16, // how dark the corners get
    },
    /** Hub and menus: same filters, gentler, colours kept for the UI. */
    menuGrade: { saturation: 0.9, contrast: 1.02, brightness: 1.02, grain: 0, vignette: 0.14 },
    /**
     * Your flat (the hub): greyscale, as the art was before it took on muted colour, with only the
     * strong accents kept (screens, the medicine cross, the light in your eyes). The HUD is not graded.
     */
    homeGrade: { saturation: 0, accent: 1, accentBand: [0.42, 0.62], contrast: 1.04, brightness: 1.02, grain: 0, vignette: 0.14 },
    /** The gun on the workbench, in 3D (render3d/gunStage.ts). Lengths are inches of gun, times are seconds. */
    bench: {
      fov: 24, // degrees up and down: a long lens, so the gun keeps its proportions
      view: { turn: -0.36, tilt: 0.2 }, // where you look from when it is whole, radians (0, 0 is square on to its right side)
      apartView: { turn: -0.44, tilt: 0.3 }, // ...and when it is in pieces
      tiltRange: [-0.5, 1.45], // how far you can drag it over
      zoomRange: [0.55, 2.6],
      apartTime: 0.95, // coming apart, first piece to last
      togetherTime: 0.62, // going back together: faster, so it slams shut
      pieceShare: 0.55, // share of that time one piece takes; the rest staggers them
      swapTime: 0.3, // an old part flying off, a new one coming in
      follow: 9, // how fast the camera and moved parts catch up, per second
      lift: 2.2, // the part you are changing comes this far toward you
      grow: 1.14, // ...and this much bigger
      bob: 0.05, // how far the loose pieces drift
      bands: [0.74, 0.34, -0.05], // like toon.bands, one more for the side away from the light
      tones: [1, 0.76, 0.54, 0.38],
      line: 1.5, // outline width, CSS px
      samples: 9e6, // most samples in a frame: fewer per pixel on a big screen
      softwarePixels: 5e5, // most pixels when the browser draws without the graphics card
    },
    /** Guns in people's hands and on the floor, in the game (render3d/gunHold.ts, heldGun.ts). Angles are radians. */
    held: {
      pxPerIn: 1.05, // game px per inch of gun (people are about 0.8, so guns are drawn a little large)
      shortPxPerIn: 1.35, // ... for a handgun, which would be lost in the hands otherwise
      wide: 2.1, // how much wider than on the workbench: true to scale, a gun from above is a line
      slim: 1.5, // ... and its barrel
      tall: 1.5, // ... and taller, which is how a gun lying on the floor shows
      // Without a graphics card, or zoomed far out, there are few samples to a game px, and what is not one
      // sample wide comes and goes along its length: a barrel falls to pieces. There guns are drawn stouter
      // still, so that the thinnest barrel (px wide) is always `samples` of them wide.
      thinnest: 0.8,
      samples: 1.2,
      // Held upright: from above you look down on the top of it. But never quite level: its top leans a
      // little toward their left, so a sliver of its right side shows, and the muzzle dips. Less when
      // they aim, but never none. (Leaned far enough to show much of its side, it looks held flat.)
      lean: { ready: 0.16, aim: 0.1, sprint: 0.2 },
      dip: { ready: 0.2, aim: 0.05, sprint: 0.38 },
      habit: 0.03, // each person's own way of holding it: up to this much more or less
      sway: 0.015, // breathing: it is never quite still
      reloadLean: 0.45, // over the other way for a reload, the magazine toward the free hand
      // Black metal in a black outline is a black stick at this size, most of all in the dark: guns are
      // drawn lighter than on the workbench, and their sides much darker than their tops (as toon.bands, tones).
      // The metal most and the furniture least (1 = the workbench's colours), or from above it is all one bar.
      lighter: { metal: 3, furniture: 1.4, other: 1.7 },
      bands: [0.85, 0.3],
      tones: [1, 0.7, 0.42],
    },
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
      // Greys, as the level is (levelGrey): a coloured light would tint it. Shots and blasts keep theirs.
      ambient: 0x727272, // unlit rooms: the light map's base (multiplied over the world)
      outdoorAmbient: 0x848484, // moonlight in the yard
      lamp: 0xe9e9e9, // ceiling lights
      streetLamp: 0xd5d5d5,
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
    // A hit draws a line across the body (along the bullet, or from the attacker for a blow); one
    // of the zones it crosses is hit, each with a chance in proportion to the length of line inside it.
    impactScatter: 2, // px, the line is nudged sideways by up to this
    // Each zone's chance is also multiplied by its kind's weight here. A shot flies at about chest
    // height, so the torso and head take more of it than their outline alone says, and the limbs
    // reaching out to the sides less. Tuned to keep the old hit mix (scripts/simulate-hits.ts).
    lineWeight: { head: 2.8, chest: 1.7, stomach: 1, arm: 0.22, leg: 0.55 } as Record<ZoneKind, number>,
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
    // Weapons put away (key 4) and small enough to hide: a calm guard notices you this much slower,
    // and from further than checkRange px only gets suspicious and walks over to look (to within
    // approachShare of checkRange). Up close he sees through it.
    conceal: { awarenessMul: 0.45, checkRange: 128, approachShare: 0.6 },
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
    // A guard who breaks backs off facing you for backOff s, then runs. Every rethink s, if you have
    // moved more than rethinkMove px, he checks his way out again.
    flee: { backOff: 0.6, backOffSpeedMul: 0.8, rethink: 1, rethinkMove: 48 },
    // Going back for a dropped gun (second thoughts, CONFIG.morale.rally): s to pick it up, and px
    // he can reach it from when he cannot walk right up to it.
    rearm: { grabTime: 0.8, reach: 40 },
    // His way out may not come closer to you than safeRadius px (or than he already is), give or
    // take slack; candidates are the nearest exit in each of `directions` sectors. No such route:
    // cornered, he surrenders.
    escape: { safeRadius: 160, slack: 16, directions: 8 },
    /**
     * Guards reload: they change magazine after `share` of what theirs holds (never fewer than
     * `min` shots), taking the gun's own reload time x timeMul. While searching for you they top up
     * once half of that is gone.
     */
    reload: { share: 0.4, min: 4, timeMul: 1.1 },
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
    /**
     * And every entrance must be this far from the objective, or the layout is drawn again:
     * `rooms` 2 means at least one whole room in between, `walk` is tiles on foot, `share` is that
     * walk against the longest one in the building, `straight` is tiles through the walls.
     */
    objectiveFar: { rooms: 2, walk: 24, share: 0.5, straight: 12, tries: 60 },
    outdoorCover: [8, 16], // min, max pieces of cover (cars, bins) outside
    coverClearance: 2, // free tiles always left between cover and the building, so there is a path round it
    sizes: { small: 6, medium: 12 }, // cells: up to 6 is a Small building, up to 12 Medium, else Large
    dogSpawnClear: 14, // tiles: guard dogs in the yard start at least this far from where you come in
    hideSpotChance: 0.55, // chance each room gets a closet (somewhere to stash a body), built into a wall
    noClosets: ['hallway', 'flat-corridor', 'club-corridor', 'hospital-corridor', 'stairwell', 'courtyard', 'container-yard', 'junk-yard'], // corridors and yards
    closetDoorGap: 2, // closets are more than this many tiles from any door
    dumpsterChance: 0.85, // a dumpster at the back of the lot or behind the building: it hides a body too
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
    // roles: chance each guard who is tough enough is a specialist (data/specialists.ts).
    // cameras: how many security cameras the building has (logic/cameras.ts), min and max.
    // locks: chance each door is locked. security: chance the objective room has a security door
    // (keycard or door charge only; one guard outside carries the keycard).
    RKE: { guardsPerRoom: 0.4, patrolChance: 0.2, minGuards: 1, maxGuards: 4, payMul: 0.6, tiers: { tweaker: 8, wage: 2 }, roles: {}, cameras: [0, 0] as [number, number], locks: 0.08, security: 0 },
    ESY: { guardsPerRoom: 0.6, patrolChance: 0.25, minGuards: 2, maxGuards: 6, payMul: 0.8, tiers: { tweaker: 4, wage: 6 }, roles: { shield: 0.06 }, cameras: [0, 1] as [number, number], locks: 0.12, security: 0 },
    MDM: { guardsPerRoom: 0.9, patrolChance: 0.35, minGuards: 3, maxGuards: 10, payMul: 1.05, tiers: { tweaker: 1, wage: 6, grunt: 3 }, roles: { shield: 0.08, marksman: 0.12, heavy: 0.05 }, cameras: [1, 2] as [number, number], locks: 0.18, security: 0.25 },
    HRD: { guardsPerRoom: 1.25, patrolChance: 0.45, minGuards: 5, maxGuards: 15, payMul: 1.35, tiers: { wage: 3, grunt: 6, merc: 1 }, roles: { shield: 0.1, marksman: 0.15, heavy: 0.08 }, cameras: [1, 3] as [number, number], locks: 0.22, security: 0.4 },
    VTR: { guardsPerRoom: 1.6, patrolChance: 0.5, minGuards: 7, maxGuards: 21, payMul: 1.6, tiers: { grunt: 6, merc: 4 }, roles: { shield: 0.1, marksman: 0.15, heavy: 0.1 }, cameras: [2, 4] as [number, number], locks: 0.26, security: 0.5 },
    PSB: { guardsPerRoom: 2.2, patrolChance: 0.55, minGuards: 9, maxGuards: 30, payMul: 1.9, tiers: { grunt: 3, merc: 7 }, roles: { shield: 0.12, marksman: 0.15, heavy: 0.12 }, cameras: [3, 5] as [number, number], locks: 0.3, security: 0.6 },
  },

  doors: {
    interactRadius: 44, // px from door centre for E to work
    pickSeconds: 4.5, // hold E at a locked door to pick the lock (quiet)
    rattleNoise: 1.5, // tiles: trying the handle of a locked door
    keycardReach: 22, // px: walk this close to a dropped keycard to take it
    guardOpenRadius: 30, // px, a moving guard opens a closed door this close
    blockedRadius: 20, // px, a door will not close on someone standing in it
    /** Shooting the padlock off (logic/lock.ts). Hits to break it: 9mm 3, 5.56 or 10mm 2, 7.62 or .44 1, a close buckshot shell 1. */
    lock: {
      hp: 400, // damage (power x velocity / 100) a padlock takes
      radius: 8, // px from the door's centre that counts as the lock
    },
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
    surrenderPerScale: 1 / 150, // per point towards Mercy
    minChance: 0.1,
    maxChance: 0.9,
    tieSeconds: 1.5, // hold E to tie up a surrendered or knocked-down enemy
    // Second thoughts while no player has eyes on him (logic/morale.ts secondThoughts). Hands up and
    // not tied: after `after` s unwatched, a perSecond chance each second that he goes back for his
    // gun (seen first, hands back up). Backing off and not yet turned to run: a fleeChance that he
    // fights on instead. Either way he comes back `margin` above his breaking point.
    rally: { after: 5, perSecond: 0.15, fleeChance: 0.35, margin: 15 },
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
    stashRadius: 34, // px from the middle of a closet's or dumpster's front
  },

  /** The Fear (-100) to Mercy (+100) scale: how much each act moves it after a mission. */
  /** Concealment: walking around with your weapons put away. */
  conceal: {
    maxFear: 40, // at Fear 40 or more, guards know your face: putting the gun away no longer helps
    maxBarrelIn: 8, // a gun hides under a jacket with a barrel shorter than this (in), and no stock or a folding one
  },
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

  /** Security cameras (logic/cameras.ts). How many a building has is per difficulty (difficulty.*.cameras). */
  cameras: {
    fov: (40 * Math.PI) / 180,
    range: 330, // px
    sweep: (50 * Math.PI) / 180, // either side of where it is mounted to point
    period: 7, // s for a full sweep there and back
    noticeTime: 1.4, // s of seeing you at the edge of its range before it calls the alarm
    nearMul: 2.5, // how much faster it notices you right under it
    decay: 0.5, // awareness lost per second out of sight
    alarmCooldown: 6, // s before it can call again
    trackSpeed: 1.6, // rad/s
    alarmRadius: 16, // tiles: guards this close come to where it saw you
    hitRadius: 7, // px: how big a target it is
    noise: 6, // tiles: how far a camera being shot out is heard
    consoleSeconds: 3, // hold E at the camera console to loop every camera in the building (a blackout kills them all)
    /** Rooms the camera console prefers (any room will do if none of these is there). */
    consoleRooms: ['camera-room', 'security-post', 'nurse-station', 'harbour-office', 'motel-office', 'loading-office', 'shop-counter', 'locker-room', 'counting-room', 'dj-booth', 'backstage', 'office', 'coat-check'],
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
    // tiles: seeing you this close with a weapon out (or a long gun that shows, or a body) frightens
    // them. Footsteps never do; gunfire and fights do.
    threatRange: 6,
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
    moralityWeight: 0.4, // per point of Fear / Mercy shift, for factions that care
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
    maxOwedRentMul: 2.5, // he will not let you owe more than this many times the current rent
  },

  /**
   * Hazard pay (logic/hazard.ts): what a building holds beyond its difficulty tag adds to the fee,
   * shown on the contract. Shares of the fee, capped.
   */
  hazard: {
    perRole: { shield: 0.05, heavy: 0.08, marksman: 0.06 } as Record<string, number>,
    perCamera: 0.025,
    perDog: 0.02,
    securityDoor: 0.1,
    max: 0.35,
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

  /** The soundtrack (data/music.ts, ui/music.ts). */
  music: {
    volume: 0.3,
    /** Tracks are evened out to this loudness before `volume`. */
    targetLufs: -16,
    /** Seconds two tracks take to fade into each other, and into the fight track. */
    fade: 1.6,
    fightFade: 0.5,
    stepMs: 50,
    /** Faded-out tracks kept loaded, so going back to one picks up where it was. */
    keepLoaded: 3,
    /** On a job the music stays under the footsteps; a fight brings it up. */
    calmVol: 0.5,
    fightVol: 0.85,
    hubVol: 0.7,
    /** Seconds without anyone fighting you before the calm track comes back. */
    fightHold: 8,
  },

  /** Santa Vs the IDF (data/santa*.ts, logic/santa.ts, scenes/Santa*.ts). Distances in tiles, times in seconds. */
  santa: {
    /** Aid: what a job is worth, and what each machine you break adds. Starting Aid buys a first part or two. */
    startAid: 400,
    jobAid: 700,
    machineAid: 40,
    sparedAid: 25,
    /** Ammo is supplied by the workshop: every job starts with this many boxes for each gun you carry. */
    ammoBoxes: 4,
    /** The candy-cane hook (F): pulls whoever you aim at to your feet, or you to a wall. */
    hook: { range: 7.5, aimWidth: 0.7, landAt: 1.1, stun: 1.4, pullSpeed: 26, selfSpeed: 17, cooldown: 3.5, noise: 3 },
    /** The sleigh-bell dash (Space or X). It dodges by moving you: nothing makes you invulnerable. */
    dash: { mul: 3.4, time: 0.2, cooldown: 1.6, noise: 5 },
    /** Christmas Spirit fills by fighting and by remembering Rudolph, and is spent on Silent Night (Z). */
    spirit: { max: 100, perKill: 9, perSpared: 14, perMachine: 16, perMemory: 50, start: 30, radius: 9, stun: 4.5 },
    /** What a present's blast does to a machine at its middle and at its edge. */
    giftDamage: { near: 900, far: 450 },
    /** Milk and cookies: gut shots healed first, then limbs. */
    cookies: { points: 3, reach: 0.9 },
    pickupReach: 1.0,
    drone: { speed: 3.4, lockRange: 6.5, lock: 1.15, freeze: 0.3, dive: 11, diveRange: 9.5, hitRadius: 0.45, lethal: 0.8, wound: 1.7, noise: 14, blind: 22 },
    /** Blasts from the air: a ring on the ground first, always. */
    strike: { warn: 1.35, lethal: 1.05, wound: 2.1, noise: 20 },
    orbital: { follow: 2.2, speed: 2.7, lock: 0.75, lethal: 1.5, wound: 2.6, noise: 26 },
    beam: { warn: 1.05, fire: 0.28, width: 0.32, range: 22 },
    /** The EMP: how often it pulses, the hum before it, and how long the lights stay out. */
    emp: { every: 17, hum: 2.4, dark: 4.5 },
    /** Silence towers: nothing makes a sound this close to one, your own boots included. */
    silenceRadius: 11,
    /** The rebranding rigs: how close they paint you, and how fast wearing it drains your Spirit. */
    paint: { radius: 2.4, drain: 2 },
    /** The present convoy: how near you must be for it to roll, its speed, and what stops it. */
    truck: { near: 7, speed: 1.25, threat: 5.5 },
    /** Claimed ground: how fast it spreads, how far, and what standing on it does. */
    claim: { grow: 0.22, max: 6, seconds: 3.2 },
    /** Seconds without a hit on him before the hesitation bar fills once. */
    hesitate: 9,
    /** A boss who gets back up: seconds out of reach while he does. */
    recover: 2.2,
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
    rentGrowth: 1.33, // each rent is this much bigger than the last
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

  /** The campaign, "Hoshea" (data/campaign.ts): the run rules above, with these changes. */
  campaign: {
    /** The Fear vs Mercy scale (-100 Fear .. +100 Mercy) in the story. */
    bandAt: 20, // messages have a Fear version at Fear 20 or more, a Mercy version at Mercy 20 or more
    renameAt: 60, // the first time a story job leaves the scale at Fear 60 or more, Baal renames him Joshua
    finaleAt: 60, // at Fear 60 Joshua kills Baal, at Mercy 60 Hoshea spares him; in between, you choose
    /** Story levels (hand-built maps, data/levels.ts). */
    reachRadius: 2.2, // tiles from Baal at which the finale's scene plays
    fuseSeconds: 2.5, // hold E on a fuse box or generator to cut the power
    lockerSeconds: 1.5, // hold E on a gun locker or armory rack to refill your ammo
    sleeperWake: 0.6, // a loud noise reaching a sleeping guard wakes him this many s later
    sleeperHearing: 0.5, // a sleeper hears a noise within this share of its radius (they sleep deeply)
    momentRadius: 3, // tiles from a level's ! mark at which its line comes up
    storyPayMul: 1.5, // story jobs pay this many times a normal contract (they are the campaign's only work)
    /**
     * No rent day, rent night or living costs: this share of every job's pay goes to the rent the
     * moment you are paid, and the rest is yours to spend on your kit.
     */
    rentShare: 0.7,
    ammoBoxes: 3, // ammo is supplied: every job starts with this many boxes for each gun you carry
  },

  /** Mission objectives (see data/objectives.ts). */
  /**
   * The words on screen in a mission (logic/missionText.ts), in seconds. The brief goes as soon as you
   * do anything; talk is a small line in the top right corner that waits until nobody is after you.
   */
  missionText: {
    briefBase: 4, // how long the brief stays if you just stand there, plus this for each letter
    briefPerChar: 0.045,
    briefFade: 0.25,
    startMove: 14, // px you walk before the mission counts as begun
    breath: 2.5, // quiet after the brief, before anybody talks
    gap: 0.7, // quiet between two lines
    lineBase: 1.8,
    linePerChar: 0.045,
    stale: 20, // a line that waited this long for a quiet moment is only in the notes
    keep: 7, // lines in the notes
    width: 290, // px a line of talk wraps at
    dim: 0.22, // how faint it gets when your aim or a guard is under it
  },
  mission: {
    briefingMs: 4000, // Rivals: how long a round's rules stay on screen
    interactRadius: 36, // px to plant a charge or untie a hostage
    plantSeconds: 2, // hold E this long to plant a charge
    untieSeconds: 1.5, // hold E this long to untie the hostage
    bugSeconds: 3, // hold E this long to plant a bug
    fuseSeconds: 6, // from planting to the blast
    blastRadius: 96, // px, anyone in the open within this dies, you included
    blastNoiseRadius: 1100, // px, every guard in this radius hears it
    /** The freed hostage follows you until they see the extraction pad, then runs for it. The job is done when they reach it. */
    hostage: { followDistance: 44, speed: 175, repathDistance: 32, runSpeed: 230, sightRange: 14 /* tiles */ },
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
    // Door charge: set on a closed door (G), blows it off its hinges after the fuse. Everyone within
    // stunRadius on the far side goes down; on your side only within nearRadius.
    breach: { fuse: 2, stunRadius: 3.5, nearRadius: 1.2, stun: 4, noise: 22 },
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
    lerp: 0.12, // 0..1, lower is smoother: the share of the way it catches up each frame at 60 fps (the same pace at any frame rate)
    walkLerp: 0.15, // the same, walking around your flat
    deadzone: { width: 80, height: 60 },
    aimLookAhead: 0.25, // camera drifts toward the cursor by this fraction
    overlayPad: 64, // px: screen-wide layers (light, darkness, rain) reach this far past the view, so a moving camera never shows their edge
  },
  debug: {
    startVisible: false,
  },

  /** Local co-op: two players on one screen. */
  /** Rivals (PvP, see logic/pvp.ts and scenes/RivalsScene.ts). */
  rivals: {
    roundSeconds: 180, // then the side with more players up takes it
    roundPauseMs: 4500, // the round result stays up this long before the next building
    teamColors: ['#7fd3ff', '#ffb74d'], // name tags in teams: blue, orange
    spawnOut: 3, // tiles out from an entrance where a side starts
    // On one machine the screen is split, a view per player. Each view is zoomed out this far, so it
    // still shows a fair stretch of the map: two players side by side, three or four in quarters.
    splitZoom: { halves: 0.75, quarters: 0.6 },
    guardGrace: 5, // s at the start of a round when guards cannot spot anyone (gunfire still brings them)
    guardClear: 7, // tiles from any guard's post where no side starts
  },
  coop: {
    bleedOutSeconds: 20, // a downed player dies after this long without help
    reviveSeconds: 3, // a teammate holds use this long to get them up
    reviveRadius: 1.6, // tiles
    leash: { x: 720, y: 330 }, // px: how far apart players may get at normal zoom; further and the camera zooms out
    zoomMin: 0.6, // the shared camera zooms out no further than this; at it the leash holds you (leash / zoomMin apart)
    zoomRate: 3, // per s: how fast the shared camera eases toward the zoom it wants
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

  /** The walkable place between missions: your flat. */
  place: {
    reach: 28, // px from a station's edge that you can use it from
    speed: 165, // px/s walking around at home (no sprinting, no aiming)
    hudTop: 64, // px of screen kept above the map for the status bar
    hudBottom: 34, // px below it for the key hints
    /** Your flat: world tiles by name (src/art3d/world.ts); no wall tiles means walls join up. */
    flat: {
      floor: ['wood', 'wood', 'wood', 'wood-b', 'wood-c', 'wood-d', 'wood-e'] as string[],
      wall: [] as string[],
      furniture: ['chair', 'table', 'plant'] as string[],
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
    protocolVersion: 3, // bump when messages change, or a seed makes a different building; older clients are refused with a message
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
