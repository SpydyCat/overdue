// Things in the live 3D view that are not people: doors that swing on their hinges, and loose
// objects (a dropped gun) that follow a Phaser object until it is destroyed. Rendering only.
import Phaser from 'phaser';
import * as THREE from 'three';
import type { Tone } from '../art3d/toon';
import { DOOR } from '../art3d/world';
import { CONFIG } from '../config';
import { doorGeom } from './items';
import { toonMaterial } from './materials';
import { Stage3D } from './stage';

const mats = new WeakMap<Stage3D, THREE.ShaderMaterial>();
/** One material for the stage's loose things (lit from the top left, like the building). */
function thingMaterial(stage: Stage3D): THREE.ShaderMaterial {
  let m = mats.get(stage);
  if (!m) mats.set(stage, (m = stage.own(toonMaterial('tilt', { id: 180 }))));
  return m;
}

const thinMats = new WeakMap<Stage3D, THREE.ShaderMaterial>();
/** One material for the stage's guns and blades, in the hand and on the floor (they turn: lit from above). */
export function thinMaterial(stage: Stage3D): THREE.ShaderMaterial {
  let m = thinMats.get(stage);
  if (!m) thinMats.set(stage, (m = stage.own(toonMaterial('top', { thin: true }))));
  return m;
}

const DOOR_W = 6;

/**
 * A door: a plank flush with one face of the gap while closed. Opening, it swings half a turn on
 * its hinge at the corner of the gap, out into the room, to lie flat along the wall beside it.
 */
export class Door3D {
  private readonly hinge = new THREE.Group();
  private readonly plank: THREE.Mesh;
  /** The plank's heading from the hinge while closed (game radians); open is half a turn on. */
  private readonly closed: number;
  private readonly len: number;
  private angle: number;
  private want: number;
  private security = false;

  /** `rect` is the door's tile; `vertical` if it is in a wall running down the screen. */
  constructor(
    stage: Stage3D,
    layer: number,
    rect: { x: number; y: number; w: number; h: number },
    vertical: boolean,
  ) {
    const len = vertical ? rect.h : rect.w;
    // The hinge: a corner of the gap; the plank runs from it across the gap (angle as a game heading).
    const hx = rect.x + rect.w;
    const hy = vertical ? rect.y : rect.y + rect.h;
    this.closed = vertical ? Math.PI / 2 : Math.PI;
    this.angle = this.want = this.closed;
    this.hinge.position.set(hx, -hy, 0);
    this.plank = new THREE.Mesh(doorGeom(len, DOOR_W, DOOR), thingMaterial(stage));
    this.plank.position.set(len / 2, -DOOR_W / 2, 0);
    this.hinge.add(this.plank);
    this.len = len;
    this.place();
    stage.add(this.hinge, layer);
  }

  /** Closed, open or blown off its hinges (gone); a security door has a red plate. */
  set(open: boolean, blown: boolean, security: boolean): void {
    this.want = open ? this.closed - Math.PI : this.closed;
    this.hinge.visible = !blown;
    if (security !== this.security) {
      this.security = security;
      const tone: Tone = security ? { color: CONFIG.colors.securityDoor, accent: true } : DOOR;
      this.plank.geometry = doorGeom(this.len, DOOR_W, tone);
    }
  }

  /** Swing toward where it should be. */
  update(dt: number): void {
    if (Math.abs(this.want - this.angle) < 1e-3) return;
    this.angle += (this.want - this.angle) * (1 - Math.exp(-dt * 12));
    this.place();
  }

  private place(): void {
    this.hinge.rotation.z = -this.angle;
  }
}

type Followable = Phaser.GameObjects.GameObject & { x: number; y: number; rotation: number; visible: boolean };

/**
 * A rigid model standing where a Phaser object is (turned with it, shown while it is), until that
 * object is destroyed. The object itself can be invisible: it is only the model's place in the game.
 * `thin`: a gun or a blade (materials.ts ToonOptions).
 */
export function follow3D(stage: Stage3D, obj: Followable, geom: THREE.BufferGeometry, layer: number, thin = false): THREE.Mesh {
  const mesh = new THREE.Mesh(geom, thin ? thinMaterial(stage) : thingMaterial(stage));
  if (thin) stage.thin.add(mesh);
  const place = () => {
    // Not in a view whose camera the object is kept out of (a split screen).
    mesh.visible = obj.visible && !(obj.cameraFilter & stage.viewBit);
    mesh.position.set(obj.x, -obj.y, 0);
    mesh.rotation.z = -obj.rotation;
  };
  place();
  stage.add(mesh, layer);
  stage.beforeRender.add(place);
  obj.once(Phaser.GameObjects.Events.DESTROY, () => {
    stage.beforeRender.delete(place);
    stage.thin.delete(mesh);
    mesh.removeFromParent();
  });
  return mesh;
}
