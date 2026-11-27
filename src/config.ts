// All tunable numbers live here.
export const CONFIG = {
  view: {
    width: 960,
    height: 540,
    background: '#1b1d22',
  },
  tileSize: 32,
  player: {
    size: 22,
    maxSpeed: 200, // px/s
    acceleration: 1800, // px/s^2 while a key is held
    deceleration: 2400, // px/s^2 when no key is held
    color: 0x4fc3f7,
  },
  walls: {
    color: 0x5a5f6b,
    floorColor: 0x2a2d34,
  },
  camera: {
    lerp: 0.12, // 0..1, lower is smoother
    deadzone: { width: 80, height: 60 },
  },
  debug: {
    startVisible: false,
  },
} as const;
