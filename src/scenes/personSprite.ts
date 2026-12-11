// A player's body drawn from the people sheet (data/art.ts PEOPLE_SHEET): the four zone layers
// stacked in hitbox order, a red copy over each wounded zone, walking legs, and one-piece poses
// (dead, downed). The gun is drawn by the caller into `gun`, between the arms and the head.
// Rendering only.
import Phaser from 'phaser';
import { PEOPLE_SHEET, peopleFrame, type PeopleFrame } from '../data/art';

const ZONE_IDS = ['legL', 'legR', 'stomach', 'chest', 'armL', 'armR', 'head'] as const;
type ZoneId = (typeof ZONE_IDS)[number];

export interface PersonLook {
  /** Wounded zone ids (config body.zones). */
  hurt: readonly string[];
  pose: 'stand' | 'dead' | 'down';
}

export class PersonSprite {
  /** Whatever sits under the body (shadow) and the gun in hand: Graphics the caller draws into. */
  readonly under: Phaser.GameObjects.Graphics;
  readonly gun: Phaser.GameObjects.Graphics;
  private readonly layers: Record<'legs' | 'torso' | 'arms' | 'head', Phaser.GameObjects.Image>;
  private readonly hurt: Record<ZoneId, Phaser.GameObjects.Image>;
  private readonly pose: Phaser.GameObjects.Image;
  private look: PersonLook = { hurt: [], pose: 'stand' };
  private walk: number | null = null;

  static available(scene: Phaser.Scene): boolean {
    return scene.textures.exists(PEOPLE_SHEET.key);
  }

  /** Builds the parts into `container` (which it empties first). `row` is the colourway. */
  constructor(scene: Phaser.Scene, readonly row: number, container: Phaser.GameObjects.Container, under?: Phaser.GameObjects.Graphics) {
    const img = (name: PeopleFrame) => scene.add.image(0, 0, PEOPLE_SHEET.key, peopleFrame(row, name));
    this.under = under ?? scene.add.graphics();
    this.gun = scene.add.graphics();
    this.layers = { legs: img('legs'), torso: img('torso'), arms: img('arms'), head: img('head') };
    this.hurt = Object.fromEntries(ZONE_IDS.map((z) => [z, img(`hurt-${z}`).setVisible(false)])) as PersonSprite['hurt'];
    this.pose = img('dead').setVisible(false);
    const L = this.layers, H = this.hurt;
    container.removeAll(false);
    container.add([this.under, L.legs, H.legL, H.legR, L.torso, H.stomach, H.chest, L.arms, H.armL, H.armR, this.gun, L.head, H.head, this.pose]);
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

  private apply(): void {
    const standing = this.look.pose === 'stand';
    for (const l of Object.values(this.layers)) l.setVisible(standing);
    this.gun.setVisible(standing);
    for (const z of ZONE_IDS) this.hurt[z].setVisible(standing && this.look.hurt.includes(z));
    this.pose.setVisible(!standing);
    if (this.look.pose !== 'stand') this.pose.setFrame(peopleFrame(this.row, this.look.pose));
    const w = this.walk;
    this.layers.legs.setFrame(peopleFrame(this.row, w === null ? 'legs' : (`walk${w}` as PeopleFrame)));
    for (const leg of ['legL', 'legR'] as const) {
      this.hurt[leg].setFrame(peopleFrame(this.row, w === null ? `hurt-${leg}` : (`hurt-${leg}-${w}` as PeopleFrame)));
    }
  }
}

/** Which walk frame to show after `dist` px walked (null when not moving). */
export function walkFrame(dist: number, speed: number, stride = 14): number | null {
  return speed < 15 ? null : Math.floor(dist / stride) % 4;
}
