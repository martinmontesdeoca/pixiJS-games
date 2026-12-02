import { Assets, Container, Graphics, Sprite, Texture } from 'pixi.js';
import type { RaceRound } from '../../../shared/racing';
import type { RaceTheme } from '../../themes/RaceThemeLoader';
import type { RaceSequence } from '../../application/racing/raceSequence';
import { raceProgress } from '../../application/racing/raceTimeline';
import { RACE_NOSE_OFFSET_PX } from './raceCamera';
import type { RaceRunnerArt } from './RaceRunnerArt';
/** Frozen winner-crossing reconstruction and a centered hero horse; never selects a winner. */
export class RaceResultView {
  readonly root = new Container();
  private readonly photo = new Container();
  private readonly celebration = new Container();
  private readonly loss = new Graphics().rect(0, -250, 1000, 1120).fill({ color: '#061a14', alpha: .88 });
  private readonly reset = new Graphics().rect(0, -250, 1000, 1120).fill('#071a15');
  private readonly first: Sprite;
  private readonly second: Sprite;
  private readonly hero: Sprite;
  private readonly surface: Sprite;
  private readonly sparkles: Graphics[] = [];
  constructor(private readonly theme: RaceTheme, private readonly art: RaceRunnerArt) {
    const backdrop = new Graphics().rect(0, -250, 1000, 1120).fill({ color: '#061a14', alpha: .9 });
    const paper = new Graphics().roundRect(110, 210, 780, 290, 12).fill('#c6c7b0').stroke({ color: '#f2da9d', width: 3 });
    for (let x = 120; x < 890; x += 16) paper.rect(x, 225, 7, 7).fill('#263d33').rect(x, 480, 7, 7).fill('#263d33');
    const surface = this.surface = new Sprite(Assets.get<Texture>(theme.ground)); surface.position.set(112, 236); surface.width = 776; surface.height = 232;
    const line = new Graphics().rect(650, 238, 3, 225).fill('#a82c2c');
    this.first = this.horse(); this.second = this.horse();
    this.first.label = 'photo-winner'; this.second.label = 'photo-runner-up';
    this.photo.addChild(backdrop, paper, surface, this.first, this.second, line);
    this.hero = this.horse();
    this.hero.label = 'victory-horse';
    const glow = new Graphics().ellipse(500, 384, 220, 80).fill({ color: '#e7ba59', alpha: .13 });
    this.celebration.addChild(new Graphics().rect(0, -250, 1000, 1120).fill({ color: '#061a14', alpha: .88 }), glow, this.hero);
    for (let i = 0; i < 18; i++) {
      const sparkle = new Graphics().circle(0, 0, i % 3 === 0 ? 3 : 2).fill('#f5d88e');
      this.sparkles.push(sparkle); this.celebration.addChild(sparkle);
    }
    this.loss.label = 'loss-backdrop';
    this.root.addChild(this.photo, this.celebration, this.loss, this.reset);
  }
  setGround(texture: Texture): void { this.surface.texture = texture; }
  update(sequence: RaceSequence, round: RaceRound | null, viewportWidth: number, reducedMotion: boolean, viewportHeight = 620): void {
    const scale = viewportWidth / 1000;
    this.root.scale.set(scale); this.root.y = (viewportHeight - 620 * scale) / 2;
    this.photo.visible = sequence.phase === 'photo'; this.celebration.visible = sequence.phase === 'celebration';
    this.loss.visible = sequence.phase === 'result';
    this.reset.visible = sequence.phase === 'reset'; this.reset.alpha = Math.sin(Math.PI * sequence.progress);
    if (!round) return;
    if (this.photo.visible) {
      const winner = round.finishOrder[0] ?? 0, runnerUp = round.finishOrder[1] ?? 1;
      const crossingMs = round.finishTimesMs[winner] ?? 0;
      const gapPx = (1 - raceProgress(crossingMs, round.finishTimesMs[runnerUp] ?? 1, runnerUp, round.presentationSeed)) * 4200;
      const frame = Math.floor(crossingMs / 1000 * this.theme.atlas.fps + winner * 3) % this.theme.atlas.frames;
      this.first.texture = this.art.frame(winner, frame);
      this.second.texture = this.art.frame(runnerUp, Math.floor(crossingMs / 1000 * this.theme.atlas.fps + runnerUp * 3) % this.theme.atlas.frames);
      this.first.position.set(650 - RACE_NOSE_OFFSET_PX * 1.2, 350);
      this.second.position.set(this.first.x - Math.min(320, gapPx * 1.2), 450);
      this.first.scale.set(1.2 * this.theme.atlas.logicalWidth / this.theme.atlas.frameWidth);
      this.second.scale.copyFrom(this.first.scale);
    }
    if (this.celebration.visible) {
      this.hero.texture = this.art.portrait(round.horseId);
      const pulse = reducedMotion ? 1 : 1 + Math.sin(sequence.progress * Math.PI * 6) * .025;
      this.hero.width = 2.3 * this.theme.atlas.logicalWidth * pulse;
      this.hero.height = 2.3 * this.theme.atlas.logicalHeight * pulse;
      this.hero.position.set(500, 365);
      this.sparkles.forEach((sparkle, index) => {
        const angle = index / this.sparkles.length * Math.PI * 2;
        const radius = 140 + (reducedMotion ? 0 : sequence.progress * 120);
        sparkle.position.set(500 + Math.cos(angle) * radius, 310 + Math.sin(angle) * radius * .6);
        sparkle.alpha = reducedMotion ? .45 : .35 + Math.sin(sequence.progress * 12 + index) ** 2 * .65;
      });
    }
  }
  private horse(): Sprite {
    const horse = new Sprite(this.art.frame(0, 0)); horse.anchor.set(this.theme.atlas.pivotX, this.theme.atlas.pivotY); return horse;
  }
}
