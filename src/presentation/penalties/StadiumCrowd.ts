import { Container, Rectangle, Sprite, Texture } from 'pixi.js';
import type { CrowdArt } from '../../themes/penaltyArt';
import { sampleCrowdMotion } from './crowdMotion';

interface Sector { readonly sprite: Sprite; readonly idle: Texture; readonly cheer: Texture }

/** Two baked poses and a bounded number of batched strips, with no per-person updates. */
export class StadiumCrowd {
  readonly root = new Container({ eventMode: 'none' });
  private readonly sectors: Sector[] = [];
  private timeSeconds = 0;
  private cheerStartSeconds = -Infinity;
  private lastRoundId: string | undefined;
  constructor(source: Texture, private readonly config: CrowdArt) {
    this.root.position.set(config.bounds.x, config.bounds.y); this.root.zIndex = 1;
    for (let index = 0; index < config.sectors; index++) {
      const makeTexture = (frame: CrowdArt['idle']): Texture => {
        const left = Math.round(index * frame.width / config.sectors);
        const right = Math.round((index + 1) * frame.width / config.sectors);
        return new Texture({ source: source.source, frame: new Rectangle(frame.x + left, frame.y, right - left, frame.height) });
      };
      const idle = makeTexture(config.idle), cheer = makeTexture(config.cheer), sprite = new Sprite(idle);
      sprite.anchor.set(0, 1);
      sprite.x = Math.round(index * config.idle.width / config.sectors) * config.bounds.width / config.idle.width;
      sprite.width = idle.width * config.bounds.width / config.idle.width; sprite.height = config.bounds.height;
      this.root.addChild(sprite); this.sectors.push({ sprite, idle, cheer });
    }
  }
  celebrate(roundId: string): void {
    if (this.lastRoundId === roundId) return;
    this.lastRoundId = roundId; this.cheerStartSeconds = this.timeSeconds;
  }
  update(timeSeconds: number, reduced: boolean): void {
    this.timeSeconds = timeSeconds;
    const elapsedMs = Number.isFinite(this.cheerStartSeconds) ? (timeSeconds - this.cheerStartSeconds) * 1000 : -1;
    for (let index = 0; index < this.sectors.length; index++) {
      const sector = this.sectors[index]; if (!sector) continue;
      const pose = sampleCrowdMotion(timeSeconds, elapsedMs, index, this.config, reduced);
      sector.sprite.texture = pose.cheering ? sector.cheer : sector.idle;
      sector.sprite.y = this.config.bounds.height + pose.offsetY;
      sector.sprite.height = this.config.bounds.height * pose.stretchY;
    }
  }
  destroy(): void {
    this.root.destroy({ children: true });
    for (const sector of this.sectors) { sector.idle.destroy(false); sector.cheer.destroy(false); }
  }
}
