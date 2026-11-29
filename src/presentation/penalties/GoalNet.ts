import { MeshPlane, Rectangle, Texture } from 'pixi.js';
import { deformNet } from './netDeformation';

interface Bounds { readonly x: number; readonly y: number; readonly width: number; readonly height: number }
interface Point { readonly x: number; readonly y: number }

/** One small deformable mesh; the background goal posts never move. */
export class GoalNet {
  readonly mesh: MeshPlane;
  private readonly texture: Texture;
  private readonly rest: Float32Array;
  private dirty = false;
  private readonly x: number;
  private readonly y: number;
  constructor(source: Texture, goal: Bounds) {
    this.x = Math.max(0, Math.floor(goal.x) - 3); this.y = Math.max(0, Math.floor(goal.y) - 3);
    const width = Math.min(source.width - this.x, Math.ceil(goal.width) + 6);
    const height = Math.min(source.height - this.y, Math.ceil(goal.height) + 6);
    this.texture = new Texture({ source: source.source, frame: new Rectangle(this.x, this.y, width, height) });
    this.mesh = new MeshPlane({ texture: this.texture, verticesX: 29, verticesY: 13 });
    // This small mesh can share the sprite batch, avoiding a retained default mesh shader.
    this.mesh.geometry.batchMode = 'batch';
    this.mesh.position.set(this.x, this.y); this.mesh.zIndex = 20;
    this.rest = this.mesh.geometry.positions.slice();
  }
  impact(point: Point, elapsedMs: number, reduced: boolean): void {
    if (reduced || elapsedMs <= 0 || elapsedMs >= 1100) { this.reset(); return; }
    deformNet(this.rest, this.mesh.geometry.positions, this.texture.width, this.texture.height,
      { x: point.x - this.x, y: point.y - this.y }, elapsedMs, false);
    this.mesh.geometry.getAttribute('aPosition').buffer.update(); this.dirty = true;
  }
  reset(): void {
    if (!this.dirty) return;
    this.mesh.geometry.positions.set(this.rest); this.mesh.geometry.getAttribute('aPosition').buffer.update(); this.dirty = false;
  }
  destroy(): void {
    const geometry = this.mesh.geometry;
    this.mesh.removeFromParent(); this.mesh.destroy(); geometry.destroy(); this.texture.destroy(false);
  }
}
