// How the gun on the workbench is shaded: the game's cel-shaded look (flat tones, black ink), for a
// thing seen close up and from any side. Metal catches the light, edges are picked out, and the
// finish and furniture are settings, not models. The ink is drawn outside the parts, on whatever is
// behind them, so small dark parts keep their shape; the part being changed is outlined in blue.
// Rendering only.
import * as THREE from 'three';
import { CONFIG } from '../config';

const VERT = /* glsl */ `
in vec3 tone;
in vec4 surf;
uniform vec3 uHome;
out vec3 vTone;
out vec4 vSurf;
out vec3 vN;
out vec3 vView;
out vec3 vAt;
out vec3 vWorld;
void main() {
  vec4 w = modelMatrix * vec4(position, 1.0);
  vec4 v = viewMatrix * w;
  vTone = tone;
  vSurf = surf;
  vN = normalize(normalMatrix * normal);
  vView = -v.xyz;
  vAt = position + uHome;
  vWorld = w.xyz;
  gl_Position = projectionMatrix * v;
}`;

const FRAG = /* glsl */ `
precision highp float;
layout(location = 0) out vec4 oColor;
layout(location = 1) out vec4 oNormal;
uniform vec3 uFinish;
uniform vec3 uFinishLow;
uniform vec3 uCamoA;
uniform vec3 uCamoB;
uniform float uCamo; // 0 plain, 1 blotches, 2 squares
uniform float uShine; // more gloss for plated finishes
uniform vec3 uFurniture;
uniform float uGrain; // 0 plain, 1 wood, 2 layers, 3 weave
uniform vec3 uWrap;
uniform float uWrapZone; // which furniture the wrap covers (WRAP in art3d/gun/pen.ts)
uniform vec4 uBands; // xyz: where the tones change
uniform vec4 uTones;
uniform float uFlag; // 0, 0.5 pointed at, 1 being changed
uniform float uDim;
uniform float uFlash;
uniform float uSweep;
uniform float uId;
in vec3 vTone;
in vec4 vSurf;
in vec3 vN;
in vec3 vView;
in vec3 vAt;
in vec3 vWorld;
float hash(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
float noise(vec3 p) {
  vec3 i = floor(p);
  vec3 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(hash(i), hash(i + vec3(1, 0, 0)), f.x), mix(hash(i + vec3(0, 1, 0)), hash(i + vec3(1, 1, 0)), f.x), f.y),
    mix(mix(hash(i + vec3(0, 0, 1)), hash(i + vec3(1, 0, 1)), f.x), mix(hash(i + vec3(0, 1, 1)), hash(i + vec3(1, 1, 1)), f.x), f.y), f.z);
}
vec3 camo(vec3 base) {
  if (uCamo < 0.5) return base;
  vec3 q = uCamo > 1.5 ? floor(vAt * 3.4) / 3.4 : vAt;
  float a = noise(q * vec3(0.75, 1.1, 1.1) + 3.0) + 0.35 * noise(q * 2.3);
  float b = noise(q * vec3(0.8, 1.2, 1.2) + 41.0) + 0.35 * noise(q * 2.1 + 9.0);
  if (a > 0.78) return uCamoA;
  if (b > 0.8) return uCamoB;
  return base;
}
vec3 furnish(vec3 base) {
  if (uGrain < 0.5) return base;
  if (uGrain < 1.5) {
    float g = sin((vAt.y * 5.0 + vAt.z * 2.0 + noise(vAt * vec3(0.45, 2.2, 2.2)) * 3.4) * 2.6);
    return base * (g > 0.35 ? 1.16 : g > -0.5 ? 1.0 : 0.8);
  }
  if (uGrain < 2.5) return base * (fract(vAt.y * 2.7 + vAt.z * 0.6 + noise(vAt * 0.5) * 0.35) > 0.5 ? 1.12 : 0.84);
  vec2 k = vec2(vAt.x + vAt.z * 0.5, vAt.y - vAt.z * 0.5) * 5.5;
  return base * (mod(floor(k.x + k.y) + floor(k.x - k.y), 2.0) > 0.5 ? 1.22 : 0.86);
}
void main() {
  vec3 n = normalize(vN);
  vec3 v = normalize(vView);
  if (dot(n, v) < 0.0) n = -n;
  float kind = vSurf.x;
  float gloss = vSurf.z;
  vec3 c = vTone;
  if (kind > 2.5) c = uWrap * vTone.x;
  else if (kind > 1.5) {
    bool wrapped = uWrapZone > 0.5 && abs(vTone.y - uWrapZone) < 0.5;
    // Tape or cloth wound round it: the turns overlap.
    c = wrapped ? uWrap * (fract(vAt.x * 0.9 - vAt.y * 0.7 + vAt.z * 0.5) < 0.12 ? 0.62 : 1.0) : furnish(uFurniture) * vTone.x;
    if (wrapped) gloss = 0.0;
  }
  else if (kind > 0.5) {
    c = camo(vTone.y > 0.5 ? uFinishLow : uFinish) * vTone.x;
    gloss = min(1.0, gloss + uShine);
  }
  if (vSurf.y < 0.5) {
    vec3 l = normalize(vec3(-0.38, 0.74, 0.55));
    float d = dot(n, l);
    float t = d > uBands.x ? uTones.x : d > uBands.y ? uTones.y : d > uBands.z ? uTones.z : uTones.w;
    // Polished metal takes the light in one hard band; every edge turned away gets a thin cold rim.
    float s = dot(n, normalize(l + v));
    float hot = s > 0.965 ? 1.0 : s > 0.9 ? 0.45 : 0.0;
    float rim = (1.0 - dot(n, v)) > 0.72 && n.x > -0.2 ? 1.0 : 0.0;
    c = c * t + (0.3 * hot * gloss * (0.35 + c)) + rim * vec3(0.07, 0.075, 0.085);
    // The glint that runs along it when it closes up.
    float g = abs(vWorld.x + vWorld.y * 0.45 - uSweep);
    c += vec3(0.5) * smoothstep(0.7, 0.0, g) * (0.4 + gloss);
  }
  c = mix(c, c * 0.72, uDim * (1.0 - vSurf.y * 0.6));
  c = mix(c, vec3(1.0), uFlash * 0.75);
  float id = mod(floor(vSurf.w + uId + 0.5), 254.0) + 1.0;
  oColor = vec4(c, id / 255.0);
  oNormal = vec4(n * 0.5 + 0.5, uFlag);
}`;

/** The gun's look, shared by every piece on the bench. */
export interface GunLook {
  finish: number;
  finishLow: number;
  camo: { kind: 0 | 1 | 2; a: number; b: number };
  shine: number;
  furniture: number;
  grain: 0 | 1 | 2 | 3;
  /** The colour of the magazine's base plate and loops, and of the wrap round `wrapZone` (pen.ts WRAP). */
  wrap: number;
  wrapZone: number;
}

const T = CONFIG.look.bench;
const shared = {
  uFinish: { value: new THREE.Color(0x222222) },
  uFinishLow: { value: new THREE.Color(0x222222) },
  uCamoA: { value: new THREE.Color(0) },
  uCamoB: { value: new THREE.Color(0) },
  uCamo: { value: 0 },
  uShine: { value: 0 },
  uFurniture: { value: new THREE.Color(0x222222) },
  uGrain: { value: 0 },
  uWrap: { value: new THREE.Color(0x222222) },
  uWrapZone: { value: 0 },
  uBands: { value: new THREE.Vector4(T.bands[0], T.bands[1], T.bands[2], 0) },
  uTones: { value: new THREE.Vector4(T.tones[0], T.tones[1], T.tones[2], T.tones[3]) },
  uSweep: { value: -1e3 },
};

export function setLook(l: GunLook): void {
  shared.uFinish.value.setHex(l.finish);
  shared.uFinishLow.value.setHex(l.finishLow);
  shared.uCamo.value = l.camo.kind;
  shared.uCamoA.value.setHex(l.camo.a);
  shared.uCamoB.value.setHex(l.camo.b);
  shared.uShine.value = l.shine;
  shared.uFurniture.value.setHex(l.furniture);
  shared.uGrain.value = l.grain;
  shared.uWrap.value.setHex(l.wrap);
  shared.uWrapZone.value = l.wrapZone;
}

/** Where the glint is along the gun (inches; far away for none). */
export const setSweep = (x: number): void => void (shared.uSweep.value = x);

/** One piece's material: they share a program and the look, and differ in the uniforms made here. */
export function gunMaterial(id: number): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3,
    vertexShader: VERT,
    fragmentShader: FRAG,
    side: THREE.DoubleSide,
    blending: THREE.NoBlending,
    uniforms: {
      ...shared,
      uHome: { value: new THREE.Vector3() },
      uFlag: { value: 0 },
      uDim: { value: 0 },
      uFlash: { value: 0 },
      uId: { value: id },
    },
  });
}

const QUAD_VERT = /* glsl */ `
void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }`;

// For each screen pixel, the samples under it. A sample near something that stands in front of it
// (or near a part, over the empty bench) is that part's outline. On a part: a seam where two
// components meet, a bright edge where one surface turns into another.
const INK_FRAG = /* glsl */ `
precision highp float;
precision highp int;
uniform sampler2D tColor;
uniform sampler2D tNormal;
uniform sampler2D tDepth;
uniform int uSS;
uniform float uLine;
uniform vec2 uNearFar;
uniform float uStep;
uniform vec3 uInk;
uniform vec3 uPick;
uniform vec3 uHover;
uniform float uWorn;
out vec4 fragOut;
ivec2 hi;
float zAt(ivec2 q) {
  if (any(lessThan(q, ivec2(0))) || any(greaterThan(q, hi))) return 1e6;
  float d = texelFetch(tDepth, q, 0).r;
  if (d >= 1.0) return 1e6;
  return uNearFar.x * uNearFar.y / (uNearFar.y - d * (uNearFar.y - uNearFar.x));
}
const vec2 AROUND[8] = vec2[8](vec2(1.0, 0.0), vec2(-1.0, 0.0), vec2(0.0, 1.0), vec2(0.0, -1.0),
  vec2(0.7071, 0.7071), vec2(-0.7071, 0.7071), vec2(0.7071, -0.7071), vec2(-0.7071, -0.7071));
float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
vec4 shade(ivec2 q) {
  float z = zAt(q);
  bool on = z < 1e5;
  float r = max(1.0, uLine);
  // Outlines, thicker round the part being changed.
  float flag = -1.0;
  for (int k = 0; k < 8; k++) {
    // With a thin line the first step lands on the same samples as the second.
    for (int j = r < 1.5 ? 2 : 1; j <= 4; j++) {
      float reach = r * (j == 4 ? 2.1 : j == 3 ? 1.5 : float(j) * 0.5);
      ivec2 p = q + ivec2(round(AROUND[k] * max(1.0, reach)));
      float zn = zAt(p);
      if (zn > 1e5 || (on && z - zn < uStep)) continue;
      float f = texelFetch(tNormal, p, 0).a;
      if (j > 2 && f < 0.4) continue;
      flag = max(flag, f);
    }
  }
  if (flag > 0.75) return vec4(uPick, 1.0);
  if (flag > 0.25) return vec4(uHover, 1.0);
  if (flag > -0.5) return vec4(uInk, 1.0);
  if (!on) return vec4(0.0);
  vec4 c = texelFetch(tColor, q, 0);
  vec3 n = texelFetch(tNormal, q, 0).rgb * 2.0 - 1.0;
  int s = max(1, int(r * 0.5 + 0.5));
  bool seam = false;
  float edge = 0.0;
  for (int k = 0; k < 4; k++) {
    ivec2 p = q + ivec2(AROUND[k]) * s;
    float zn = zAt(p);
    if (zn > 1e5 || abs(zn - z) > uStep) continue;
    if (floor(texelFetch(tColor, p, 0).a * 255.0 + 0.5) > floor(c.a * 255.0 + 0.5)) seam = true;
    vec3 m = texelFetch(tNormal, p, 0).rgb * 2.0 - 1.0;
    if (dot(n, m) < 0.86 && n.y + n.z * 0.6 >= m.y + m.z * 0.6) edge = 1.0;
  }
  if (seam) return vec4(c.rgb * 0.42, 1.0);
  if (edge > 0.0) {
    float wear = uWorn > 0.5 ? 0.16 + 0.34 * step(0.35, hash(floor(vec2(q) / 7.0))) : 0.0;
    return vec4(c.rgb * 1.22 + 0.055 + wear, 1.0);
  }
  return vec4(c.rgb, 1.0);
}
void main() {
  hi = textureSize(tDepth, 0) - 1;
  ivec2 o = ivec2(gl_FragCoord.xy);
  vec4 sum = vec4(0.0);
  for (int y = 0; y < 3; y++) {
    if (y >= uSS) break;
    for (int x = 0; x < 3; x++) {
      if (x >= uSS) break;
      sum += shade(o * uSS + ivec2(x, y));
    }
  }
  fragOut = sum / float(uSS * uSS);
}`;

export function gunInk(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3,
    vertexShader: QUAD_VERT,
    fragmentShader: INK_FRAG,
    depthTest: false,
    depthWrite: false,
    transparent: true,
    premultipliedAlpha: true,
    uniforms: {
      tColor: { value: null },
      tNormal: { value: null },
      tDepth: { value: null },
      uSS: { value: 2 },
      uLine: { value: 2 },
      uNearFar: { value: new THREE.Vector2(1, 100) },
      uStep: { value: 0.3 },
      uInk: { value: new THREE.Color(CONFIG.look.toon.ink) },
      uPick: { value: new THREE.Color(0x4fc3f7) },
      uHover: { value: new THREE.Color(0xe8ecf2) },
      uWorn: { value: 0 },
    },
  });
}

/** The bench top: a cutting mat, its lines fading out from the middle. */
export function matMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3,
    transparent: true,
    depthTest: false,
    depthWrite: false,
    vertexShader: /* glsl */ `
      out vec2 vAt;
      uniform vec2 uMid;
      void main() {
        vec4 w = modelMatrix * vec4(position, 1.0);
        vAt = w.xz - uMid;
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: /* glsl */ `
      precision highp float;
      in vec2 vAt;
      uniform float uReach;
      out vec4 fragOut;
      float lines(float every, float wide) {
        vec2 g = abs(fract(vAt / every - 0.5) - 0.5) * every;
        vec2 aa = fwidth(vAt) * 0.8;
        vec2 l = 1.0 - smoothstep(vec2(wide), vec2(wide) + aa, g);
        return max(l.x, l.y);
      }
      void main() {
        float fade = 1.0 - smoothstep(0.25, 1.0, length(vAt / vec2(uReach, uReach * 0.62)));
        float a = max(lines(1.0, 0.004) * 0.1, lines(5.0, 0.02) * 0.24);
        fragOut = vec4(vec3(0.82, 0.86, 0.92), a * fade);
      }`,
    uniforms: { uMid: { value: new THREE.Vector2() }, uReach: { value: 30 } },
  });
}

/** The gun's shadow on the bench: every piece pressed flat onto it along the light. */
export function shadowMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3,
    transparent: true,
    depthTest: false,
    depthWrite: false,
    side: THREE.DoubleSide,
    // Each pixel is darkened once, however many pieces are over it.
    stencilWrite: true,
    stencilFunc: THREE.EqualStencilFunc,
    stencilRef: 0,
    stencilZPass: THREE.IncrementStencilOp,
    vertexShader: /* glsl */ `
      uniform float uFloor;
      void main() {
        vec4 w = modelMatrix * vec4(position, 1.0);
        float h = w.y - uFloor;
        w.xyz -= vec3(-0.22, 1.0, 0.34) * h;
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: /* glsl */ `
      precision highp float;
      uniform float uDark;
      out vec4 fragOut;
      void main() { fragOut = vec4(0.0, 0.0, 0.0, uDark); }`,
    uniforms: { uFloor: { value: 0 }, uDark: { value: 0.3 } },
  });
}

/** Light in the air: a laser's line or a lamp's cone, fading along its length (x 0..1). Added over the picture. */
export function beamMaterial(color: number, strength: number): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3,
    transparent: true,
    depthTest: false,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.CustomBlending,
    blendSrc: THREE.OneFactor,
    blendDst: THREE.OneFactor,
    blendEquation: THREE.AddEquation,
    vertexShader: /* glsl */ `
      out float vX;
      void main() {
        vX = position.x;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      precision highp float;
      in float vX;
      uniform vec3 uColor;
      uniform float uPower;
      out vec4 fragOut;
      void main() { fragOut = vec4(uColor * uPower * pow(1.0 - vX, 1.6), 0.0); }`,
    uniforms: { uColor: { value: new THREE.Color(color) }, uPower: { value: strength } },
  });
}
