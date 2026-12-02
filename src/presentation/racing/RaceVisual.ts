import { RaceStartingGates } from './RaceStartingGates';
import { RaceResultView } from './RaceResultView';
import { RaceRunnerArt } from './RaceRunnerArt';
import { RacePlayerMarker } from './RacePlayerMarker';
import type { RaceSequence } from '../../application/racing/raceSequence';
import { RaceScenery } from './RaceScenery';
import { RaceDust } from './RaceDust';
import { raceFieldCameraX, raceRunoutX, RACE_FINISH_X } from './raceCamera';
import { Assets, Container, Graphics, Sprite, Text, Texture } from 'pixi.js';
import type { RaceTheme } from '../../themes/RaceThemeLoader';
import type { RaceRound } from '../../../shared/racing';
import { raceProgress } from '../../application/racing/raceTimeline';

/** Static track geometry and six recycled actors. Only transforms/textures change per tick. */
export class RaceVisual {
  readonly root = new Container();
  private viewportWidth = 1000;
  private viewportHeight = 620;
  private readonly scenery: RaceScenery;
  private readonly finish = new Container();
  private readonly gates: RaceStartingGates;
  private readonly result: RaceResultView;
  private readonly actors: { root: Container; horse: Sprite; dust: RaceDust }[] = [];
  private readonly art: RaceRunnerArt;
  private readonly markers: Text[] = [];
  private readonly playerMarker: RacePlayerMarker;
  constructor(private readonly theme: RaceTheme) {
    this.gates = new RaceStartingGates(theme);
    this.scenery = new RaceScenery(Assets.get<Texture>(theme.background), Assets.get<Texture>(theme.ground), theme.scenery.standParallax, theme.scenery.railTop);
    this.root.addChild(this.scenery.root);
    this.art = new RaceRunnerArt(theme, Assets.get<Texture>(theme.atlas.src),
      new Map(theme.runners.map((runner) => [runner.id, Assets.get<Texture>(runner.portrait)])));
    for (let i = 0; i <= 5; i++) {
      const label = new Text({ text: `${i * 200} m`, style: { fontFamily: 'Arial', fontSize: 14, fill: '#e5e9bd', fontWeight: 'bold' } });
      label.y = 594; this.markers.push(label); this.root.addChild(label);
    }
    this.root.addChild(this.finish, this.gates.back);
    const post = new Graphics().rect(-4, 185, 8, 400).fill('#ffefbc');
    for (let row = 0; row < 24; row++) for (let col = 0; col < 2; col++)
      post.rect(col * 10 - 10, 210 + row * 15, 10, 15).fill((row + col) % 2 ? '#17291e' : '#fff3d0');
    this.finish.addChild(post);
    const flag = new Text({ text: '1000 m', style: { fontFamily: 'Arial', fontSize: 16, fill: '#fff3d0', fontWeight: 'bold' } });
    flag.position.set(-34, 160); this.finish.addChild(flag);
    for (let i = 0; i < 6; i++) {
      const root = new Container();
      const horse = new Sprite(this.art.frame(i, theme.atlas.idleFrame)); horse.anchor.set(theme.atlas.pivotX, theme.atlas.pivotY); horse.width = theme.atlas.logicalWidth; horse.height = theme.atlas.logicalHeight;
      const badge = new Graphics().circle(-4, -52, 13).fill(theme.runners.find((runner) => runner.id === i)?.color ?? theme.colors.accent);
      const number = new Text({ text: String(i + 1), style: { fontFamily: 'Arial', fontSize: 16, fontWeight: 'bold', fill: '#ffffff', stroke: { color: '#14251a', width: 2 } } });
      number.anchor.set(.5); number.position.set(-4, -52);
      const dust = new RaceDust(Assets.get<Texture>(theme.dust));
      root.addChild(dust.root, horse, badge, number); this.root.addChild(root); this.actors.push({ root, horse, dust });
    }
    this.root.addChild(this.gates.front, this.scenery.foreground);
    this.playerMarker = new RacePlayerMarker(theme.playerMarkerColor); this.root.addChild(this.playerMarker.root);
    this.result = new RaceResultView(theme, this.art); this.root.addChild(this.result.root);
  }
  resize(width: number, height = 620): void {
    this.viewportWidth = width; this.viewportHeight = height; this.scenery.resize(height); this.gates.resize(height);
    for (const marker of this.markers) marker.y = height - 26;
    this.finish.scale.y = height / 620;
  }
  setSurface(id: string): void {
    const surface = this.theme.surfaces.find((entry) => entry.id === id);
    if (!surface) throw new Error('Unknown race surface');
    const ground = Assets.get<Texture>(surface.ground);
    this.scenery.setGround(ground); this.result.setGround(ground);
    for (const actor of this.actors) actor.dust.setSurface(surface.dustTint, surface.dustAlpha, surface.dustScale);
  }
  update(round: RaceRound | null, elapsedMs: number, selected: number, reducedMotion: boolean, sequence: RaceSequence): number[] {
    const inGates = sequence.phase === 'gates' || sequence.phase === 'countdown' || (sequence.phase === 'reset' && sequence.progress >= .5);
    const activeRound = inGates ? null : round;
    const elapsed = activeRound ? elapsedMs : 0;
    const positions = this.actors.map((_, id) => activeRound ? raceProgress(elapsed, activeRound.finishTimesMs[id] ?? 1, id, activeRound.presentationSeed) : 0);
    const camera = raceFieldCameraX(positions, this.viewportWidth, this.theme.atlas.logicalWidth);
    this.scenery.update(camera);
    this.finish.x = RACE_FINISH_X - camera; this.finish.visible = this.finish.x < 1100;
    const doorOpen = Math.min(1, Math.max(0, elapsed / 400));
    this.gates.update(100 - camera, doorOpen, inGates || 100 - camera > -220);
    this.markers.forEach((marker, i) => { marker.x = 100 + i * 840 - camera; });
    this.actors.forEach((actor, id) => {
      const p = positions[id] ?? 0;
      const running = elapsed > 0 && !!activeRound;
      const afterFinishMs = activeRound ? Math.max(0, elapsed - (activeRound.finishTimesMs[id] ?? 0)) : 0;
      actor.root.position.set(raceRunoutX(p, afterFinishMs) - camera, 258 + id * (58 + (this.viewportHeight - 620) / 5));
      const frame = running && !reducedMotion ? Math.floor(elapsed / 1000 * this.theme.atlas.fps + id * 3) % this.theme.atlas.frames : this.theme.atlas.idleFrame;
      actor.root.visible = actor.root.x < this.viewportWidth + this.theme.atlas.logicalWidth && !['photo', 'celebration', 'result'].includes(sequence.phase);
      actor.horse.texture = this.art.frame(id, frame);
      actor.dust.update(elapsed, id, running, reducedMotion);
      actor.root.alpha = running && id !== selected ? .86 : 1;
    });
    const player = this.actors[selected];
    if (player) this.playerMarker.update(player.root.x, player.root.y,
      player.root.visible && ['countdown', 'racing', 'runout'].includes(sequence.phase), elapsed, reducedMotion);
    this.result.update(sequence, round, this.viewportWidth, reducedMotion, this.viewportHeight);
    return positions;
  }
  destroy(): void { this.gates.destroy(); this.scenery.destroy(); this.art.destroy(); }
}
