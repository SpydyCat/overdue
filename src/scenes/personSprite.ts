// A body drawn from the cel-shaded sheets (src/art3d/people.ts): the zone layers stacked in hitbox
// order, a red copy over each wounded zone, walking legs, and one-piece poses (dead, downed, tied,
// hands up). People and guard dogs share it; a rig says which frames make up which. The gun is drawn
// by the caller into `gun`, between the arms and the head. Rendering only.
import Phaser from 'phaser';
import { ART_KEYS } from '../art3d';
import { DOG_FRAMES, HUMAN_FRAMES } from '../art3d/people';

export type Pose = 'stand' | 'dead' | 'down' | 'tied' | 'surrender';

/** How a sheet's frames stack into a body. */
export interface Rig {
  key: string; // the sheet texture
  frames: readonly string[]; // one row per look
  /** Bottom to top. `walk`: the layer has frames '<name>-w0'..'-w3'. Wound overlays sit on their layer. */
  layers: { frame: string; walk?: boolean; wounds: { zone: string; walk?: boolean }[] }[];
  gunAbove: string; // the layer the gun is drawn over
  poses: readonly Pose[];
}

export const HUMAN_RIG: Rig = {
  key: ART_KEYS.people,
  frames: HUMAN_FRAMES,
  layers: [
    { frame: 'legs', walk: true, wounds: [{ zone: 'legL', walk: true }, { zone: 'legR', walk: true }] },
    { frame: 'torso', wounds: [{ zone: 'stomach' }, { zone: 'chest' }] },
    { frame: 'arms', wounds: [{ zone: 'armL' }, { zone: 'armR' }] },
    { frame: 'head', wounds: [{ zone: 'head' }] },
  ],
  gunAbove: 'arms',
  poses: ['dead', 'down', 'tied', 'surrender'],
};

export const DOG_RIG: Rig = {
  key: ART_KEYS.dog,
  frames: DOG_FRAMES,
  layers: [
    { frame: 'legs', walk: true, wounds: ['legFL', 'legFR', 'legBL', 'legBR', 'tail'].map((zone) => ({ zone })) },
    { frame: 'body', wounds: [{ zone: 'stomach' }, { zone: 'chest' }] },
    { frame: 'head', wounds: [{ zone: 'head' }, { zone: 'snout' }] },
  ],
  gunAbove: 'head',
  poses: ['dead', 'down'],
};

export interface PersonLook {
  /** Wounded zone ids (config body.zones / body.dogZones). */
  hurt: readonly string[];
  pose: Pose;
}

export class PersonSprite {
  /** Whatever sits under the body (shadow) and the gun in hand: Graphics the caller draws into. */
  readonly under: Phaser.GameObjects.Graphics;
  readonly gun: Phaser.GameObjects.Graphics;
  private readonly layers: Phaser.GameObjects.Image[];
  private readonly wounds: { zone: string; walk: boolean; img: Phaser.GameObjects.Image }[] = [];
  private readonly pose: Phaser.GameObjects.Image;
  private look: PersonLook = { hurt: [], pose: 'stand' };
  private walk: number | null = null;

  static available(scene: Phaser.Scene, rig: Rig = HUMAN_RIG): boolean {
    return scene.textures.exists(rig.key);
  }

  /**
   * Builds the parts into `container`, just above `under` if it is in there (anything else in the
   * container stays). `row` is the look (data/looks.ts).
   */
  constructor(
    scene: Phaser.Scene,
    readonly row: number,
    container: Phaser.GameObjects.Container,
    under?: Phaser.GameObjects.Graphics,
    readonly rig: Rig = HUMAN_RIG,
  ) {
    const img = (name: string) => scene.add.image(0, 0, rig.key, this.frame(name));
    this.under = under ?? scene.add.graphics();
    this.gun = scene.add.graphics();
    const parts: Phaser.GameObjects.GameObject[] = [];
    this.layers = rig.layers.map((l) => {
      const layer = img(l.frame);
      parts.push(layer);
      for (const w of l.wounds) {
        const wound = img(`hurt-${w.zone}`).setVisible(false);
        this.wounds.push({ zone: w.zone, walk: !!w.walk, img: wound });
        parts.push(wound);
      }
      if (l.frame === rig.gunAbove) parts.push(this.gun);
      return layer;
    });
    this.pose = img(rig.poses[0]).setVisible(false);
    parts.push(this.pose);
    const at = container.getIndex(this.under);
    if (at < 0) container.addAt(this.under, 0);
    container.addAt(parts, (at < 0 ? 0 : at) + 1);
  }

  set(look: PersonLook): void {
    this.look = look;
    this.apply();
  }

  /** The walk frame (0..3), or null standing still. */
  setWalk(frame: number | null): void {
    if (frame === this.walk) return;
    this.walk = frame;
    this.apply();
  }

  private frame(name: string): number {
    const i = this.rig.frames.indexOf(name);
    if (i < 0) throw new Error(`no frame ${name}`);
    return this.row * this.rig.frames.length + i;
  }

  private apply(): void {
    const pose = this.rig.poses.includes(this.look.pose) ? this.look.pose : this.look.pose === 'stand' ? 'stand' : 'down';
    const standing = pose === 'stand';
    const w = this.walk;
    this.rig.layers.forEach((l, i) => {
      this.layers[i].setVisible(standing).setFrame(this.frame(l.walk && w !== null ? `${l.frame}-w${w}` : l.frame));
    });
    this.gun.setVisible(standing);
    for (const wound of this.wounds) {
      wound.img.setVisible(standing && this.look.hurt.includes(wound.zone));
      if (wound.walk) wound.img.setFrame(this.frame(w === null ? `hurt-${wound.zone}` : `hurt-${wound.zone}-w${w}`));
    }
    this.pose.setVisible(!standing);
    if (!standing) this.pose.setFrame(this.frame(pose));
  }
}

/** Which walk frame to show after `dist` px walked (null when not moving). */
export function walkFrame(dist: number, speed: number, stride = 14): number | null {
  return speed < 15 ? null : Math.floor(dist / stride) % 4;
}
