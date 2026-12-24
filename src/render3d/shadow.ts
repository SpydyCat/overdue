// The shadows the building casts, drawn once from the real models: everything standing is flattened
// along the light (from the top left, so shadows fall down and to the right), a barrel's round and a
// car's the shape of a car. One picture for the whole map, so it costs nothing per frame.
// Rendering only.
import * as THREE from 'three';
import { CONFIG } from '../config';
import { SOFTWARE_GL } from '../ui/resolution';
import { sharedRenderer } from './stage';

const VERT = /* glsl */ `
uniform vec3 uSkew;
void main() {
  vec4 w = modelMatrix * vec4(position, 1.0);
  w.xy += uSkew.xy * clamp(w.z, 0.0, uSkew.z);
  gl_Position = projectionMatrix * viewMatrix * w;
}`;
const FRAG = /* glsl */ `
void main() { gl_FragColor = vec4(0.0, 0.0, 0.0, 1.0); }`;

/** The shadow of `geoms` over a map w x h game px, black on clear, or null if it cannot be drawn. */
export function castShadows(geoms: readonly THREE.BufferGeometry[], w: number, h: number): HTMLCanvasElement | null {
  const shared = sharedRenderer();
  if (!shared || !geoms.length) return null;
  const S = CONFIG.look.shadow;
  const r = shared.r;
  const most = SOFTWARE_GL ? S.softwareMaxSize : S.maxSize;
  const k = Math.min(1, most / Math.max(w, h), r.capabilities.maxTextureSize / Math.max(w, h));
  const pw = Math.max(1, Math.round(w * k));
  const ph = Math.max(1, Math.round(h * k));
  const mat = new THREE.ShaderMaterial({
    vertexShader: VERT,
    fragmentShader: FRAG,
    side: THREE.DoubleSide,
    blending: THREE.NoBlending,
    uniforms: { uSkew: { value: new THREE.Vector3(S.x, -S.y, S.height) } },
  });
  const rt = new THREE.WebGLRenderTarget(pw, ph, { samples: SOFTWARE_GL ? 0 : 4 });
  const scene = new THREE.Scene();
  for (const g of geoms) {
    const mesh = new THREE.Mesh(g, mat);
    mesh.frustumCulled = false;
    scene.add(mesh);
  }
  const cam = new THREE.OrthographicCamera(0, w, 0, -h, 1, 700);
  cam.position.set(0, 0, 300);
  const px = new Uint8Array(pw * ph * 4);
  try {
    r.setRenderTarget(rt);
    r.setScissorTest(false);
    r.setClearColor(0x000000, 0);
    r.clear(true, true, false);
    r.render(scene, cam);
    r.readRenderTargetPixels(rt, 0, 0, pw, ph, px);
  } finally {
    r.setRenderTarget(null);
    rt.dispose();
    mat.dispose();
  }
  const canvas = document.createElement('canvas');
  canvas.width = pw;
  canvas.height = ph;
  const ctx = canvas.getContext('2d')!;
  const img = ctx.createImageData(pw, ph);
  // GL counts rows from the bottom.
  for (let y = 0; y < ph; y++) img.data.set(px.subarray((ph - 1 - y) * pw * 4, (ph - y) * pw * 4), y * pw * 4);
  ctx.putImageData(img, 0, 0);
  return canvas;
}
