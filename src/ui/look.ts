// The look: art sheets graded down to fit the game, a colour grade + film grain + vignette shader
// over the camera, and the light map (lit rooms, dark rooms, flashlights, muzzle flashes).
// Rendering only: nothing here changes what anyone can see or hit.
import Phaser from 'phaser';
import { CONFIG } from '../config';
import { DOOR_FRAMES, PEOPLE_SHEET, RIOT_SHEET, SHEETS, WEAPON_SHEET } from '../data/art';
import type { Vec2 } from '../logic/movement';

// ---------------------------------------------------------------- sheets

const RAW = (key: string) => `${key}-raw`;
export const LIGHT_KEY = 'look-light'; // a soft white disc for glows

/** Queue the art sheets (once; later missions reuse them). */
export function preloadArt(scene: Phaser.Scene): void {
  for (const s of [...Object.values(SHEETS), WEAPON_SHEET]) {
    if (!scene.textures.exists(RAW(s.key)) && !scene.textures.exists(s.key)) scene.load.image(RAW(s.key), s.file);
  }
  // People are used as drawn (no grade), so they load straight in as spritesheets.
  for (const p of [PEOPLE_SHEET, RIOT_SHEET]) {
    if (!scene.textures.exists(p.key)) scene.load.spritesheet(p.key, p.file, { frameWidth: p.size, frameHeight: p.size });
  }
}

/** True once the graded sheets exist (they are missing if the files failed to load). */
export const artReady = (scene: Phaser.Scene) => Object.values(SHEETS).every((s) => scene.textures.exists(s.key));

/**
 * Make the graded copies of the sheets: most of the colour drained, darker, flatter. Done once with
 * a canvas so it costs nothing per frame. Also makes the soft light disc.
 */
function gradeImage(img: HTMLImageElement, g: { saturation: number; contrast: number; brightness: number }): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = img.width;
  canvas.height = img.height;
  const ctx = canvas.getContext('2d')!;
  ctx.drawImage(img, 0, 0);
  const data = ctx.getImageData(0, 0, img.width, img.height);
  const p = data.data;
  for (let i = 0; i < p.length; i += 4) {
    const l = 0.299 * p[i] + 0.587 * p[i + 1] + 0.114 * p[i + 2];
    for (let k = 0; k < 3; k++) {
      let v = l + (p[i + k] - l) * g.saturation;
      v = (v - 128) * g.contrast + 128;
      p[i + k] = Math.max(0, Math.min(255, v * g.brightness));
    }
  }
  ctx.putImageData(data, 0, 0);
  return canvas;
}

export function gradeSheets(scene: Phaser.Scene): void {
  const g = CONFIG.look.sheets;
  for (const s of [...Object.values(SHEETS), WEAPON_SHEET]) {
    if (scene.textures.exists(s.key) || !scene.textures.exists(RAW(s.key))) continue;
    const img = scene.textures.get(RAW(s.key)).getSourceImage() as HTMLImageElement;
    const tex = scene.textures.addCanvas(s.key, gradeImage(img, g))!;
    scene.textures.remove(RAW(s.key));
    if (s === SHEETS.d) {
      for (const [name, [tile, x, y, w, h]] of Object.entries(DOOR_FRAMES)) {
        tex.add(name, 0, (tile % SHEETS.d.cols) * 16 + x, Math.floor(tile / SHEETS.d.cols) * 16 + y, w, h);
      }
    }
    if ('frames' in s && s.frames) {
      // Sprite sheets (cars, props): one frame per 16 px tile, named by its index.
      for (let i = 0; i < s.cols * s.rows; i++) tex.add(String(i), 0, (i % s.cols) * 16, Math.floor(i / s.cols) * 16, 16, 16);
    }
    if (s === WEAPON_SHEET) {
      // One frame per gun, named by its index on the sheet.
      const n = WEAPON_SHEET.size;
      for (let i = 0; i < (img.width / n) * (img.height / n); i++) tex.add(String(i), 0, (i % (img.width / n)) * n, Math.floor(i / (img.width / n)) * n, n, n);
    }
  }
  if (!scene.textures.exists(LIGHT_KEY)) {
    const size = 128;
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = size;
    const ctx = canvas.getContext('2d')!;
    const grad = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
    grad.addColorStop(0, 'rgba(255,255,255,1)');
    grad.addColorStop(0.4, 'rgba(255,255,255,0.55)');
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
    scene.textures.addCanvas(LIGHT_KEY, canvas);
  }
}

// ---------------------------------------------------------------- screen filters

const FRAG = `
precision mediump float;
uniform sampler2D uMainSampler;
uniform vec2 uResolution;
uniform float uTime;
uniform float uSaturation;
uniform float uContrast;
uniform float uBrightness;
uniform vec3 uShadowTint;
uniform vec3 uHighlightTint;
uniform float uGrain;
uniform float uVignette;
varying vec2 outTexCoord;

float hash(vec2 p) {
  p = fract(p * vec2(443.897, 441.423));
  p += dot(p, p.yx + 19.19);
  return fract((p.x + p.y) * p.x);
}

void main() {
  vec4 c = texture2D(uMainSampler, outTexCoord);
  vec3 col = c.rgb;
  float l = dot(col, vec3(0.299, 0.587, 0.114));
  col = mix(vec3(l), col, uSaturation);
  col = (col - 0.5) * uContrast + 0.5;
  col *= uBrightness;
  col *= mix(uShadowTint, uHighlightTint, smoothstep(0.05, 0.75, l));
  vec2 uv = outTexCoord - 0.5;
  uv.x *= uResolution.x / uResolution.y;
  float v = smoothstep(0.95, 0.3, length(uv));
  col *= mix(1.0 - uVignette, 1.0, v);
  vec2 px = floor(outTexCoord * uResolution);
  float n = hash(px + floor(uTime * 24.0) * vec2(17.0, 31.0)) - 0.5;
  col += n * uGrain * (1.2 - l);
  gl_FragColor = vec4(clamp(col, 0.0, 1.0), c.a);
}`;

export interface GradeSettings {
  saturation: number;
  contrast: number;
  brightness: number;
  shadowTint?: readonly number[];
  highlightTint?: readonly number[];
  grain: number;
  vignette: number;
}

/** Colour grade, film grain and vignette as one camera post effect. */
export class GradePipeline extends Phaser.Renderer.WebGL.Pipelines.PostFXPipeline {
  settings: GradeSettings = CONFIG.look.grade;

  constructor(game: Phaser.Game) {
    super({ game, name: 'Grade', fragShader: FRAG });
  }

  onPreRender(): void {
    const s = this.settings;
    const shadow = s.shadowTint ?? [1, 1, 1];
    const high = s.highlightTint ?? [1, 1, 1];
    this.set2f('uResolution', this.renderer.width, this.renderer.height);
    this.set1f('uTime', this.game.loop.time / 1000);
    this.set1f('uSaturation', s.saturation);
    this.set1f('uContrast', s.contrast);
    this.set1f('uBrightness', s.brightness);
    this.set3f('uShadowTint', shadow[0], shadow[1], shadow[2]);
    this.set3f('uHighlightTint', high[0], high[1], high[2]);
    this.set1f('uGrain', s.grain);
    this.set1f('uVignette', s.vignette);
  }
}

/** Put the filters on a camera (WebGL only; the canvas renderer just goes without). */
export function applyGrade(cam: Phaser.Cameras.Scene2D.Camera, settings: GradeSettings): void {
  if (cam.scene.sys.renderer.type !== Phaser.WEBGL) return;
  cam.setPostPipeline(GradePipeline);
  const p = cam.getPostPipeline(GradePipeline);
  const one = Array.isArray(p) ? p[0] : p;
  if (one) (one as GradePipeline).settings = settings;
}

// ---------------------------------------------------------------- light map

export interface StaticLight {
  pos: Vec2;
  radius: number; // px
  color: number;
  poly: Vec2[]; // where its light reaches (walls cut it off)
}

interface Flash {
  pos: Vec2;
  radius: number;
  alpha: number;
  color: number;
  ms: number;
  left: number;
}

const css = (c: number, a = 1) => `rgba(${(c >> 16) & 255},${(c >> 8) & 255},${c & 255},${a})`;

/**
 * A screen-sized texture multiplied over the world: white where it is lit, the ambient colour where
 * it is not. The fixed lights (rooms, street lamps) are painted once into a blurred canvas; each
 * frame that is copied in and the moving lights (your glow and flashlight, muzzle flashes, blasts)
 * are added on top.
 */
export class LightMap {
  private rt: Phaser.GameObjects.RenderTexture;
  private base: Phaser.GameObjects.Image;
  private glow: Phaser.GameObjects.Image;
  private beam: Phaser.GameObjects.Graphics;
  private flashes: Flash[] = [];
  private readonly key: string;

  constructor(
    scene: Phaser.Scene,
    world: { width: number; height: number },
    view: { width: number; height: number }, // size of the light layer: the widest view, plus a pad
    isOutdoors: (x: number, y: number) => boolean,
    tile: number,
    lights: StaticLight[],
    depth: number,
  ) {
    const L = CONFIG.look.lighting;
    const res = L.resolution;
    const w = Math.ceil(world.width * res);
    const h = Math.ceil(world.height * res);
    const paint = document.createElement('canvas');
    paint.width = w;
    paint.height = h;
    const ctx = paint.getContext('2d')!;
    // Ambient: dim indoors, moonlit outside.
    for (let y = 0; y < world.height; y += tile) {
      for (let x = 0; x < world.width; x += tile) {
        ctx.fillStyle = css(isOutdoors(x + tile / 2, y + tile / 2) ? L.outdoorAmbient : L.ambient);
        ctx.fillRect(Math.floor(x * res), Math.floor(y * res), Math.ceil(tile * res) + 1, Math.ceil(tile * res) + 1);
      }
    }
    ctx.globalCompositeOperation = 'lighter';
    for (const l of lights) {
      ctx.save();
      ctx.beginPath();
      l.poly.forEach((p, i) => (i ? ctx.lineTo(p.x * res, p.y * res) : ctx.moveTo(p.x * res, p.y * res)));
      ctx.closePath();
      ctx.clip();
      const r = l.radius * res;
      const grad = ctx.createRadialGradient(l.pos.x * res, l.pos.y * res, 0, l.pos.x * res, l.pos.y * res, r);
      const k = L.lampIntensity;
      grad.addColorStop(0, css(l.color, k));
      grad.addColorStop(0.35, css(l.color, k * 0.7));
      grad.addColorStop(0.7, css(l.color, k * 0.25));
      grad.addColorStop(1, css(l.color, 0));
      ctx.fillStyle = grad;
      ctx.fillRect(l.pos.x * res - r, l.pos.y * res - r, r * 2, r * 2);
      ctx.restore();
    }
    // Soften the shadow edges.
    const soft = document.createElement('canvas');
    soft.width = w;
    soft.height = h;
    const sctx = soft.getContext('2d')!;
    sctx.filter = `blur(${L.blur}px)`;
    sctx.drawImage(paint, 0, 0);
    this.key = 'look-lightmap';
    if (scene.textures.exists(this.key)) scene.textures.remove(this.key);
    scene.textures.addCanvas(this.key, soft);

    // Pinned to the world at the view's top left each frame (see update), so it holds when the camera zooms.
    this.rt = scene.add.renderTexture(0, 0, view.width, view.height).setOrigin(0).setDepth(depth);
    this.rt.setBlendMode(Phaser.BlendModes.MULTIPLY);
    this.base = scene.make.image({ key: this.key, origin: 0 }, false).setScale(1 / res);
    this.glow = scene.make.image({ key: LIGHT_KEY }, false).setBlendMode(Phaser.BlendModes.ADD);
    this.beam = scene.make.graphics({}, false).setBlendMode(Phaser.BlendModes.ADD);
  }

  /** A light that fades out over `ms` (a shot, a blast). Radius in px. */
  /** Take the light map down (the power went out mid-mission). */
  destroy(): void {
    this.rt.destroy();
    this.base.destroy();
    this.glow.destroy();
    this.beam.destroy();
    this.flashes = [];
  }

  flash(pos: Vec2, radius: number, alpha: number, ms: number, color = 0xffd9a0): void {
    this.flashes.push({ pos: { ...pos }, radius, alpha, color, ms, left: ms });
  }

  /**
   * Rebuild this frame's light: the fixed lights, a faint glow around each player (`you`), a little
   * light over what they can see (`views`) and their flashlight beams (`beams`). Polygons are in
   * world space.
   */
  update(cam: Phaser.Cameras.Scene2D.Camera, dtMs: number, you: Vec2[], beams: Vec2[][], views: Vec2[][] = []): void {
    const L = CONFIG.look.lighting;
    const ts = CONFIG.tileSize;
    const vx = cam.worldView.x - CONFIG.camera.overlayPad;
    const vy = cam.worldView.y - CONFIG.camera.overlayPad;
    const rt = this.rt;
    rt.setPosition(vx, vy);
    rt.clear();
    rt.draw(this.base, -vx, -vy);
    const disc = (p: Vec2, radius: number, alpha: number, color: number) => {
      this.glow.setDisplaySize(radius * 2, radius * 2).setAlpha(alpha).setTint(color);
      rt.draw(this.glow, p.x - vx, p.y - vy);
    };
    for (const p of you) disc(p, L.playerGlow * ts, L.playerGlowAlpha, 0xffffff);
    const g = this.beam;
    g.clear();
    for (const view of views) {
      if (view.length <= 2) continue;
      g.fillStyle(0xffffff, L.visionLight);
      g.fillPoints(view.map((p) => ({ x: p.x - vx, y: p.y - vy })), true);
    }
    for (const beam of beams) {
      if (beam.length <= 2) continue;
      // Three nested cones, brighter towards you, so the beam fades with distance.
      const o = beam[0];
      for (const [reach, a] of [[1, 0.35], [0.7, 0.35], [0.4, 0.3]] as const) {
        g.fillStyle(0xfff1d6, a * L.flashlight.alpha * 1.6);
        g.fillPoints(
          beam.map((p) => ({ x: o.x + (p.x - o.x) * reach - vx, y: o.y + (p.y - o.y) * reach - vy })),
          true,
        );
      }
    }
    rt.draw(g, 0, 0);
    this.flashes = this.flashes.filter((f) => (f.left -= dtMs) > 0);
    for (const f of this.flashes) disc(f.pos, f.radius, f.alpha * (f.left / f.ms), f.color);
  }

  setVisible(v: boolean): void {
    this.rt.setVisible(v);
  }
}
