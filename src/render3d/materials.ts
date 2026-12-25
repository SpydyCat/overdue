// The live cel-shaded look, on the GPU: a toon material (three flat tones of grey from the light,
// colour only for accents) that also writes each part's id into alpha, and the ink pass that turns
// a supersampled render of it into screen pixels with smooth black outlines, by the same rules as the CPU
// ink of the art sheets (art3d/ink.ts). Rendering only.
import * as THREE from 'three';
import { CONFIG } from '../config';
import { gunGrowth } from './gunHold';

/** Straight above (things that turn: people, doors), or above and to the top left (the building). */
export type LightMode = 'top' | 'tilt';

// three's y runs up the screen (game y negated): the top-left light is (-x, +y).
const LIGHTS: Record<LightMode, THREE.Vector3> = {
  top: new THREE.Vector3(0, 0, 1),
  tilt: new THREE.Vector3(-0.3, 0.3, 0.9).normalize(),
};

const TOON_VERT = /* glsl */ `
in vec3 tone;
in float glow;
in float keep;
in float part;
out vec3 vTone;
out float vGlow;
out float vKeep;
out float vPart;
out vec3 vN;
out vec2 vXY;
#ifdef HURT
in float zone;
uniform float uHurt;
out float vHurt;
#endif
#ifdef THIN
in vec3 swell; // guns (heldGun.ts); nothing on other thin things
uniform float uGrow;
#endif
void main() {
  vec4 w = modelMatrix * vec4(position, 1.0);
#ifdef HURT
  vHurt = zone > 0.5 ? mod(floor(uHurt / exp2(floor(zone + 0.5))), 2.0) : 0.0;
#endif
  vN = normalize(mat3(modelMatrix) * normal);
#ifdef THIN
  w.xyz += (vN + mat3(modelMatrix) * swell) * uGrow;
#endif
  vTone = tone;
  vGlow = glow;
  vKeep = keep;
  vPart = part;
  vXY = w.xy;
  gl_Position = projectionMatrix * viewMatrix * w;
}`;

const TOON_FRAG = /* glsl */ `
uniform vec3 uLight;
uniform vec2 uBands;
uniform vec3 uTones;
uniform float uHatch;
uniform float uId;
uniform vec2 uIds;
uniform float uGrey;
in vec3 vTone;
in float vGlow;
in float vKeep;
in float vPart;
in vec3 vN;
in vec2 vXY;
#ifdef HURT
uniform vec3 uBlood;
in float vHurt;
#endif
out vec4 fragOut;
void main() {
  vec3 n = normalize(vN);
  float d = dot(n, uLight);
  float t = d > uBands.x ? uTones.x : d > uBands.y ? uTones.y : uTones.z;
  vec3 c = vTone;
  // A wall's top is hatched, like a wall cut through on a plan: lines along x - y = 8k (game axes).
  // Only the dark wall itself (its pale caps stay clean).
  if (uHatch > 0.5 && n.z > 0.7 && c.r < 0.3 && fract((vXY.x + vXY.y) / 8.0) < 0.16) c = vec3(0.24);
  // A level drawn in grey: everything but the accents (glowing or marked to keep it) loses its
  // colour, by the luma tint() made it with (art3d/tone.ts), so it goes back to its grey exactly.
  if (uGrey > 0.5 && vKeep < 0.5) c = vec3(dot(c, vec3(0.299, 0.587, 0.114)));
#ifdef HURT
  // A wounded zone is soaked red (an accent: the grade keeps its colour).
  if (vHurt > 0.5) c = uBlood;
#endif
  c *= mix(t, 1.0, vGlow);
  float id = mod(floor(vPart + uId + 0.5), uIds.y) + uIds.x;
  fragOut = vec4(c, id / 255.0);
}`;

export interface ToonOptions {
  /** Cross-hatch on upward faces (building walls). */
  hatch?: boolean;
  /** Added to every part id, so two things side by side never share one (no seam would show). */
  id?: number;
  /** Paint wounded zones red: the geometry has a `zone` per vertex, setHurt() says which are hit. */
  hurt?: boolean;
  /**
   * A thin thing in the hand or on the floor (a gun, a knife). An outline inside its edges, as everything
   * else has it, would leave nothing of it: it goes round the outside (put its mesh in Stage3D.thin), and
   * its top and its side are told apart more strongly (CONFIG.look.held).
   */
  thin?: boolean;
}

/** The part ids as the ink reads them (the first, how many): ordinary things', and thin things'. */
const IDS = new THREE.Vector2(1, 240);
const THIN_IDS = new THREE.Vector2(241, 14);

/** The blood red of wounds on a body. */
export const BLOOD = 0xb3181c;

/**
 * Grey or not, for every toon material at once: one uniform they all share, set by the stage that
 * is drawing (Stage3D.grey) just before it draws, as all stages draw with one renderer.
 */
const GREY = { value: 0 };

/** Draw the next frame in grey (a level: only accents and blood keep their colour) or in colour. */
export function setGrey(on: boolean): void {
  GREY.value = on ? 1 : 0;
}

/** How much bigger thin things are drawn, game px all round: one uniform they all share, as GREY is. */
const GROW = { value: 0 };

/** Say how many samples the next frame has to a game px: thin things are drawn so that they hold together. */
export function setSampling(perPx: number): void {
  GROW.value = gunGrowth(perPx);
}

/** Which zones (bit n for zone n) a hurt-capable material paints red. */
export function setHurt(m: THREE.ShaderMaterial, bits: number): void {
  m.uniforms.uHurt.value = bits;
}

/** The toon material for baked geometry (bake.ts: tone, glow, keep and part on each vertex). */
export function toonMaterial(light: LightMode, o: ToonOptions = {}): THREE.ShaderMaterial {
  const { bands, tones } = o.thin ? CONFIG.look.held : CONFIG.look.toon;
  return new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3,
    vertexShader: TOON_VERT,
    fragmentShader: TOON_FRAG,
    side: THREE.DoubleSide,
    blending: THREE.NoBlending,
    defines: { ...(o.hurt && { HURT: 1 }), ...(o.thin && { THIN: 1 }) },
    uniforms: {
      uGrow: GROW,
      uHurt: { value: 0 },
      uBlood: { value: new THREE.Color(BLOOD) },
      uLight: { value: LIGHTS[light] },
      uBands: { value: new THREE.Vector2(bands[0], bands[1]) },
      uTones: { value: new THREE.Vector3(tones[0], tones[1], tones[2]) },
      uHatch: { value: o.hatch ? 1 : 0 },
      uId: { value: o.id ?? 0 },
      uIds: { value: o.thin ? THIN_IDS : IDS },
      uGrey: GREY,
    },
  });
}

const INK_VERT = /* glsl */ `
void main() {
  gl_Position = vec4(position.xy, 0.0, 1.0);
}`;

// For each output pixel, look at its ss x ss samples. A sample is outline where something within
// uLine samples of it is empty or stands above it by more than uStep (so the line goes on the lower
// surface), seam where a neighbour half as far is a different part at about the same height. The
// pixel is the average of its samples, as opaque as the share of them drawn (premultiplied), so
// edges and lines come out smooth.
// THIN: the same again just where there are thin things (toonMaterial's `thin`), in place of what the
// ordinary pass drew there. Their outline goes on the empty samples round them, not on their own, and is
// half as wide (but at least a sample), or it is most of what you see of them; and where one part of a
// thing stands over another (a gun over its magazine) there is only a seam.
const INK_FRAG = /* glsl */ `
precision highp float;
precision highp int;
uniform sampler2D tColor;
uniform sampler2D tDepth;
uniform int uSS;
uniform float uStep;
uniform float uSeam;
uniform float uLine;
uniform vec3 uInk;
uniform vec2 uOrigin;
out vec4 fragOut;
ivec2 hi;
float depthAt(ivec2 q) { return texelFetch(tDepth, clamp(q, ivec2(0), hi), 0).r; }
float idAt(ivec2 q) { return floor(texelFetch(tColor, clamp(q, ivec2(0), hi), 0).a * 255.0 + 0.5); }
const vec2 AROUND[8] = vec2[8](vec2(1.0, 0.0), vec2(-1.0, 0.0), vec2(0.0, 1.0), vec2(0.0, -1.0),
  vec2(0.7071, 0.7071), vec2(-0.7071, 0.7071), vec2(0.7071, -0.7071), vec2(-0.7071, -0.7071));
#ifdef THIN
const float THIN_ID = 240.5;
#endif
bool outline(ivec2 q, float d, float r) {
#ifdef THIN
  bool empty = d >= 1.0;
  bool thin = !empty && idAt(q) > THIN_ID;
#endif
  int j0 = r < 1.5 ? 2 : 1; // a line one sample wide: both distances are the same sample
  for (int k = 0; k < 8; k++) {
    for (int j = j0; j <= 2; j++) {
      ivec2 n = q + ivec2(round(AROUND[k] * max(1.0, r * float(j) * 0.5)));
      float dn = depthAt(n);
#ifdef THIN
      if (j != j0 && idAt(n) > THIN_ID) continue;
      if (empty || thin) {
        if (dn < 1.0 && (empty ? idAt(n) > THIN_ID : d - dn > uStep && idAt(n) < THIN_ID)) return true;
        continue;
      }
#endif
      if (dn >= 1.0 || d - dn > uStep) return true;
    }
  }
  return false;
}
bool seam(ivec2 q, float d, float id, int s) {
  for (int k = 0; k < 4; k++) {
    ivec2 n = q + ivec2(AROUND[k]) * s;
    float dn = depthAt(n);
#ifdef THIN
    if (id > THIN_ID && dn < 1.0 && idAt(n) > id) return true;
#endif
    if (dn >= 1.0 || abs(dn - d) > uStep) continue;
    if (idAt(n) > id) return true;
  }
  return false;
}
void main() {
  hi = textureSize(tDepth, 0) - 1;
  ivec2 o = ivec2(gl_FragCoord.xy - uOrigin);
  float r = max(1.0, floor(uLine + 0.5));
  int s = max(1, int(r * 0.5 + 0.5));
  vec3 sum = vec3(0.0);
  float drawn = 0.0;
  for (int sy = 0; sy < 4; sy++) {
    if (sy >= uSS) break;
    for (int sx = 0; sx < 4; sx++) {
      if (sx >= uSS) break;
      ivec2 q = o * uSS + ivec2(sx, sy);
      float d = texelFetch(tDepth, q, 0).r;
#ifdef THIN
      if (d >= 1.0 && !outline(q, d, r)) continue;
#else
      if (d >= 1.0) continue;
#endif
      drawn += 1.0;
      if (outline(q, d, r)) {
        sum += uInk;
        continue;
      }
      vec4 c = texelFetch(tColor, q, 0);
      sum += c.rgb * (seam(q, d, floor(c.a * 255.0 + 0.5), s) ? uSeam : 1.0);
    }
  }
  float total = float(uSS * uSS);
  fragOut = vec4(sum / total, drawn / total);
}`;

/** The ink pass: a full-screen triangle pair reading a render target's colour and depth. `thin`: the one for over thin things. */
export function inkMaterial(thin = false): THREE.ShaderMaterial {
  const T = CONFIG.look.toon;
  const ink = new THREE.Color(T.ink);
  return new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3,
    vertexShader: INK_VERT,
    fragmentShader: INK_FRAG,
    defines: thin ? { THIN: 1 } : {},
    depthTest: false,
    depthWrite: false,
    blending: THREE.NoBlending,
    uniforms: {
      tColor: { value: null },
      tDepth: { value: null },
      uSS: { value: 2 },
      uStep: { value: 0 },
      uSeam: { value: T.seam },
      uLine: { value: 2 },
      uInk: { value: new THREE.Vector3(ink.r, ink.g, ink.b) },
      uOrigin: { value: new THREE.Vector2() },
    },
  });
}
