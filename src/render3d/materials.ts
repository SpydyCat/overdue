// The live cel-shaded look, on the GPU: a toon material (three flat tones of grey from the light,
// colour only for accents) that also writes each part's id into alpha, and the ink pass that turns
// a supersampled render of it into game pixels with black outlines, by the same rules as the CPU
// ink of the art sheets (art3d/ink.ts). Rendering only.
import * as THREE from 'three';
import { CONFIG } from '../config';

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
in float part;
out vec3 vTone;
out float vGlow;
out float vPart;
out vec3 vN;
out vec2 vXY;
#ifdef HURT
in float zone;
uniform float uHurt;
out float vHurt;
#endif
void main() {
  vec4 w = modelMatrix * vec4(position, 1.0);
#ifdef HURT
  vHurt = zone > 0.5 ? mod(floor(uHurt / exp2(floor(zone + 0.5))), 2.0) : 0.0;
#endif
  vN = normalize(mat3(modelMatrix) * normal);
  vTone = tone;
  vGlow = glow;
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
in vec3 vTone;
in float vGlow;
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
#ifdef HURT
  // A wounded zone is soaked red (an accent: the grade keeps its colour).
  if (vHurt > 0.5) c = uBlood;
#endif
  c *= mix(t, 1.0, vGlow);
  float id = mod(floor(vPart + uId + 0.5), 254.0) + 1.0;
  fragOut = vec4(c, id / 255.0);
}`;

export interface ToonOptions {
  /** Cross-hatch on upward faces (building walls). */
  hatch?: boolean;
  /** Added to every part id, so two things side by side never share one (no seam would show). */
  id?: number;
  /** Paint wounded zones red: the geometry has a `zone` per vertex, setHurt() says which are hit. */
  hurt?: boolean;
}

/** The blood red of wounds on a body. */
export const BLOOD = 0xb3181c;

/** Which zones (bit n for zone n) a hurt-capable material paints red. */
export function setHurt(m: THREE.ShaderMaterial, bits: number): void {
  m.uniforms.uHurt.value = bits;
}

/** The toon material for baked geometry (bake.ts: tone, glow and part on each vertex). */
export function toonMaterial(light: LightMode, o: ToonOptions = {}): THREE.ShaderMaterial {
  const T = CONFIG.look.toon;
  return new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3,
    vertexShader: TOON_VERT,
    fragmentShader: TOON_FRAG,
    side: THREE.DoubleSide,
    blending: THREE.NoBlending,
    defines: o.hurt ? { HURT: 1 } : {},
    uniforms: {
      uHurt: { value: 0 },
      uBlood: { value: new THREE.Color(BLOOD) },
      uLight: { value: LIGHTS[light] },
      uBands: { value: new THREE.Vector2(T.bands[0], T.bands[1]) },
      uTones: { value: new THREE.Vector3(T.tones[0], T.tones[1], T.tones[2]) },
      uHatch: { value: o.hatch ? 1 : 0 },
      uId: { value: o.id ?? 0 },
    },
  });
}

const INK_VERT = /* glsl */ `
void main() {
  gl_Position = vec4(position.xy, 0.0, 1.0);
}`;

// For each output pixel, look at its ss x ss samples. A sample is outline where a neighbour is empty
// or stands above it by more than uStep (so the line goes on the lower surface), seam where a
// neighbour is a different part at about the same height. Then: ink if any sample is outline and
// enough of them are drawn; else the samples' average (darker on a seam), if enough are drawn.
const INK_FRAG = /* glsl */ `
precision highp float;
precision highp int;
uniform sampler2D tColor;
uniform sampler2D tDepth;
uniform int uSS;
uniform float uStep;
uniform float uSeam;
uniform float uCut;
uniform float uLineCut;
uniform vec3 uInk;
uniform vec2 uOrigin;
out vec4 fragOut;
float idAt(ivec2 q) { return floor(texelFetch(tColor, q, 0).a * 255.0 + 0.5); }
void main() {
  ivec2 o = ivec2(gl_FragCoord.xy - uOrigin);
  ivec2 size = textureSize(tDepth, 0);
  int drawn = 0;
  int lines = 0;
  int seams = 0;
  vec3 sum = vec3(0.0);
  for (int sy = 0; sy < 4; sy++) {
    if (sy >= uSS) break;
    for (int sx = 0; sx < 4; sx++) {
      if (sx >= uSS) break;
      ivec2 q = o * uSS + ivec2(sx, sy);
      float d = texelFetch(tDepth, q, 0).r;
      if (d >= 1.0) continue;
      drawn++;
      vec4 c = texelFetch(tColor, q, 0);
      sum += c.rgb;
      float id = floor(c.a * 255.0 + 0.5);
      int mark = 0;
      for (int k = 0; k < 4; k++) {
        ivec2 n = q + (k == 0 ? ivec2(1, 0) : k == 1 ? ivec2(-1, 0) : k == 2 ? ivec2(0, 1) : ivec2(0, -1));
        if (n.x < 0 || n.y < 0 || n.x >= size.x || n.y >= size.y) continue;
        float dn = texelFetch(tDepth, n, 0).r;
        if (dn >= 1.0 || d - dn > uStep) { mark = 2; break; }
        float idn = idAt(n);
        if (idn != id && idn > id && abs(dn - d) <= uStep) mark = 1;
      }
      if (mark == 2) lines++;
      else if (mark == 1) seams++;
    }
  }
  float share = float(drawn) / float(uSS * uSS);
  if (lines > 0 && share >= uLineCut) fragOut = vec4(uInk, 1.0);
  else if (drawn > 0 && share >= uCut) fragOut = vec4(sum / float(drawn) * (seams > 0 ? uSeam : 1.0), 1.0);
  else fragOut = vec4(0.0);
}`;

/** The ink pass: a full-screen triangle pair reading a render target's colour and depth. */
export function inkMaterial(): THREE.ShaderMaterial {
  const T = CONFIG.look.toon;
  const ink = new THREE.Color(T.ink);
  return new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3,
    vertexShader: INK_VERT,
    fragmentShader: INK_FRAG,
    depthTest: false,
    depthWrite: false,
    blending: THREE.NoBlending,
    uniforms: {
      tColor: { value: null },
      tDepth: { value: null },
      uSS: { value: 2 },
      uStep: { value: 0 },
      uSeam: { value: T.seam },
      uCut: { value: T.cut },
      uLineCut: { value: T.lineCut },
      uInk: { value: new THREE.Vector3(ink.r, ink.g, ink.b) },
      uOrigin: { value: new THREE.Vector2() },
    },
  });
}
