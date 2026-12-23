// The look: the cel-shaded art sheets (src/art3d, made once with three.js), a grade + vignette (+
// optional film grain, off by default) shader over the camera that drains colour to grey and keeps
// the strong accents (blood, screens), and the light map (lit rooms, dark rooms, flashlights, muzzle flashes).
// Rendering only: nothing here changes what anyone can see or hit.
import Phaser from 'phaser';
import { ART_KEYS, installArt } from '../art3d';
import { greyOf } from '../art3d/tone';
import { CONFIG } from '../config';
import type { Vec2 } from '../logic/movement';
import { hideFromCameras, RES } from './resolution';

// ---------------------------------------------------------------- sheets

export const LIGHT_KEY = 'look-light'; // a soft white disc for glows

/** A colour for something drawn in a level: its grey when levels are grey (CONFIG.look.levelGrey). */
export const levelColor = (color: number): number => (CONFIG.look.levelGrey ? greyOf(color) : color);

/** True once the art sheets are in the game's textures. */
export const artReady = (scene: Phaser.Scene) => scene.textures.exists(ART_KEYS.world);

/**
 * Make the art sheets if they are not made yet (the first time takes a moment) and add them to the
 * game's textures; also the soft light disc. Safe to call from every scene's create.
 */
export function prepareArt(scene: Phaser.Scene): void {
  installArt(scene.textures);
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
uniform float uAccent;
uniform vec2 uAccentBand;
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
  // Colour drains towards grey by uSaturation, except strong colour (the accents: blood, screens,
  // lasers), which uAccent keeps.
  float hi = max(col.r, max(col.g, col.b));
  float lo = min(col.r, min(col.g, col.b));
  float sat = hi > 0.001 ? (hi - lo) / hi : 0.0;
  float keep = max(uSaturation, uAccent * smoothstep(uAccentBand.x, uAccentBand.y, sat));
  col = mix(vec3(l), col, keep);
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
  /** 0..1: how much strong colour survives a low saturation (the accents). */
  accent?: number;
  /** Saturation (0..1, of the brightest channel) from which colour starts to survive, and is all kept. */
  accentBand?: readonly number[];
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
    this.set1f('uAccent', s.accent ?? 0);
    const band = s.accentBand ?? [0.4, 0.6];
    this.set2f('uAccentBand', band[0], band[1]);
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

/** The moving lights for one camera's picture (world space). */
export interface LiveLights {
  you: Vec2[]; // a faint glow around each player
  beams: Vec2[][]; // flashlight beams, each starting at its light
  views: Vec2[][]; // what each player sees, lit a little (star-shaped around its eye: `eyes`)
  eyes: Vec2[]; // the eye each view polygon is seen from
}

/**
 * Draw a polygon that is star-shaped around `o` (every edge seen from it, as a sight or beam polygon
 * is) as a fan of triangles from `o`: the same shape fillPoints gives, without Phaser working out
 * the triangles again (earcut) each time it is drawn, which a mask does for every masked object.
 */
export function fillFan(g: Phaser.GameObjects.Graphics, o: Vec2, pts: readonly Vec2[], dx = 0, dy = 0, k = 1): void {
  const n = pts.length;
  if (n < 2) return;
  const ox = (o.x - dx) * k;
  const oy = (o.y - dy) * k;
  for (let i = 0; i < n; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % n];
    g.fillTriangle(ox, oy, (a.x - dx) * k, (a.y - dy) * k, (b.x - dx) * k, (b.y - dy) * k);
  }
}

/** One camera's light layer: a texture over its view (plus a pad), drawn only by that camera. */
interface LightView {
  cam: Phaser.Cameras.Scene2D.Camera;
  rt: Phaser.GameObjects.RenderTexture;
}

/**
 * A screen-sized texture multiplied over the world: white where it is lit, the ambient colour where
 * it is not. The fixed lights (rooms, street lamps) are painted once into a blurred canvas; each
 * frame that is copied in and the moving lights (your glow and flashlight, muzzle flashes, blasts)
 * are added on top. Each world camera (one, or a view each on a split screen) gets its own texture,
 * as many texels as its view has px at normal zoom: a camera zoomed out draws the world smaller into
 * it rather than drawing a bigger one (on a shared screen that used to cost more than everything else
 * the second player brings).
 */
export class LightMap {
  private views: LightView[];
  private base: Phaser.GameObjects.Image;
  private glow: Phaser.GameObjects.Image;
  private beam: Phaser.GameObjects.Graphics;
  private flashes: Flash[] = [];
  private readonly key: string;
  private readonly res: number;

  constructor(
    scene: Phaser.Scene,
    world: { width: number; height: number },
    cams: readonly Phaser.Cameras.Scene2D.Camera[], // a light layer for each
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

    this.res = res;
    // Pinned to the world at the view's top left each frame (see update), so it holds when the camera zooms.
    const all = cams.reduce((m, c) => m | c.id, 0);
    const pad = CONFIG.camera.overlayPad;
    this.views = cams.map((cam) => {
      const rt = scene.add
        .renderTexture(0, 0, Math.ceil(cam.width / RES) + 2 * pad, Math.ceil(cam.height / RES) + 2 * pad)
        .setOrigin(0)
        .setDepth(depth)
        .setBlendMode(Phaser.BlendModes.MULTIPLY);
      if (cams.length > 1) hideFromCameras(rt, all & ~cam.id); // only its own camera draws it
      return { cam, rt };
    });
    this.base = scene.make.image({ key: this.key, origin: 0 }, false).setScale(1 / res);
    this.glow = scene.make.image({ key: LIGHT_KEY }, false).setBlendMode(Phaser.BlendModes.ADD);
    this.beam = scene.make.graphics({}, false).setBlendMode(Phaser.BlendModes.ADD);
  }

  /** Take the light map down (the power went out mid-mission). */
  destroy(): void {
    for (const v of this.views) v.rt.destroy();
    this.views = [];
    this.base.destroy();
    this.glow.destroy();
    this.beam.destroy();
    this.flashes = [];
  }

  /** A light that fades out over `ms` (a shot, a blast). Radius in px. */
  flash(pos: Vec2, radius: number, alpha: number, ms: number, color = 0xffd9a0): void {
    this.flashes.push({ pos: { ...pos }, radius, alpha, color, ms, left: ms });
  }

  /**
   * Rebuild this frame's light for every camera: the fixed lights, then the moving ones `lit` gives
   * for that camera: a faint glow around each player, a little light over what they can see and
   * their flashlight beams. Shots and blasts light every view.
   */
  update(dtMs: number, lit: (cam: Phaser.Cameras.Scene2D.Camera) => LiveLights): void {
    this.flashes = this.flashes.filter((f) => (f.left -= dtMs) > 0);
    for (const v of this.views) this.draw(v, lit(v.cam));
  }

  private draw({ cam, rt }: LightView, lit: LiveLights): void {
    const L = CONFIG.look.lighting;
    const ts = CONFIG.tileSize;
    // k: texels per world px. 1 at normal zoom; a camera zoomed out puts more world in the same texels.
    const k = cam.zoom / RES;
    const pad = CONFIG.camera.overlayPad / k;
    const vx = cam.worldView.x - pad;
    const vy = cam.worldView.y - pad;
    rt.setPosition(vx, vy).setScale(1 / k);
    rt.clear();
    this.base.setScale(k / this.res);
    rt.draw(this.base, -vx * k, -vy * k);
    const disc = (p: Vec2, radius: number, alpha: number, color: number) => {
      this.glow.setDisplaySize(radius * 2 * k, radius * 2 * k).setAlpha(alpha).setTint(color);
      rt.draw(this.glow, (p.x - vx) * k, (p.y - vy) * k);
    };
    for (const p of lit.you) disc(p, L.playerGlow * ts, L.playerGlowAlpha, 0xffffff);
    const g = this.beam;
    g.clear();
    g.fillStyle(0xffffff, L.visionLight);
    lit.views.forEach((view, i) => {
      if (view.length > 2) fillFan(g, lit.eyes[i] ?? view[0], view, vx, vy, k);
    });
    for (const beam of lit.beams) {
      if (beam.length <= 2) continue;
      // Three nested cones, brighter towards you, so the beam fades with distance.
      const o = beam[0];
      for (const [reach, a] of [[1, 0.35], [0.7, 0.35], [0.4, 0.3]] as const) {
        g.fillStyle(levelColor(0xfff1d6), a * L.flashlight.alpha * 1.6);
        fillFan(
          g,
          o,
          beam.map((p) => ({ x: o.x + (p.x - o.x) * reach, y: o.y + (p.y - o.y) * reach })),
          vx,
          vy,
          k,
        );
      }
    }
    rt.draw(g, 0, 0);
    for (const f of this.flashes) disc(f.pos, f.radius, f.alpha * (f.left / f.ms), f.color);
  }

  setVisible(v: boolean): void {
    for (const view of this.views) view.rt.setVisible(v);
  }
}
