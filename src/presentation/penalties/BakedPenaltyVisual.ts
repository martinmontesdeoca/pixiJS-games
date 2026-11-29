import { Container, Graphics, Sprite } from 'pixi.js';
import type { PenaltyAim, PenaltyRound } from '../../../shared/penalties';
import type { PenaltyFrame } from '../../application/penalties/penaltyTimeline';
import type { LoadedPenaltyArt } from '../../themes/PenaltyArtLoader';
import type { KitColors } from '../../themes/penaltyArt';
import type { PenaltyTheme } from '../../themes/penaltyTheme';
import type { PenaltyVisual } from './PenaltyVisual';
import { BakedActor } from './BakedActor';
import { BakedBall } from './BakedBall';
import { DEFAULT_BALL_PHYSICS } from '../../application/penalties/ballTrajectory';
import { keeperAimOffset, sampleKeeperBall, sampleKeeperPose } from '../../application/penalties/keeperPresentation';
import { aimToPoint } from '../../application/penalties/penaltyAim';
import { GoalAim } from './GoalAim';
import { GoalNet } from './GoalNet';
import { StadiumCrowd } from './StadiumCrowd';

export class BakedPenaltyVisual implements PenaltyVisual {
  readonly root = new Container({ sortableChildren: true });
  readonly width: number; readonly height: number; readonly contactMs: number;
  private readonly keeper: BakedActor;
  private readonly striker: BakedActor;
  private readonly ball: Sprite;
  private readonly ballAnimation: BakedBall;
  private readonly net: GoalNet;
  private readonly crowd: StadiumCrowd | undefined;
  private readonly shadow = new Graphics().ellipse(0, 0, 28, 9).fill({ color: '#000000', alpha: .3 });
  private readonly aim: GoalAim;
  constructor(private readonly art: LoadedPenaltyArt, private theme: PenaltyTheme, select: (aim: PenaltyAim) => void) {
    const manifest = art.manifest;
    this.width = manifest.width; this.height = manifest.height;
    const kick = manifest.clips['striker-kick'];
    this.contactMs = (kick.contactFrame ?? 0) * 1000 / kick.fps;
    const background = new Sprite(art.background); background.width = this.width; background.height = this.height;
    this.net = new GoalNet(art.net, manifest.goal);
    this.keeper = new BakedActor(art); this.keeper.sprite.zIndex = 25;
    this.striker = new BakedActor(art); this.striker.sprite.zIndex = 40;
    this.ballAnimation = new BakedBall(art); this.ball = this.ballAnimation.sprite;
    this.ball.zIndex = 30; this.shadow.zIndex = 8;
    this.root.addChild(background, this.shadow, this.ball, this.net.mesh, this.keeper.sprite, this.striker.sprite);
    if (manifest.crowd && art.crowd) {
      this.crowd = new StadiumCrowd(art.crowd, manifest.crowd); this.root.addChild(this.crowd.root);
    }
    if (art.foreground) {
      const foreground = new Sprite(art.foreground); foreground.zIndex = 2;
      foreground.width = this.width; foreground.height = this.height; this.root.addChild(foreground);
    }
    this.aim = new GoalAim(manifest.goal, select); this.root.addChild(this.aim.root);
    this.applyTheme(theme); this.reset();
  }
  target(zone: number, aim?: PenaltyAim) {
    if (aim) return aimToPoint(aim, this.art.manifest.goal);
    const target = this.art.manifest.targets?.[zone];
    if (target) return target;
    const goal = this.art.manifest.goal;
    return { x: goal.x + goal.width * (.17 + zone % 3 * .33), y: goal.y + goal.height * (zone < 3 ? .28 : .76) };
  }
  get celebrationDurationMs(): number { return this.art.manifest.crowd?.celebrateMs ?? this.theme.penalties?.celebrateMs ?? 1250; }
  applyTheme(theme: PenaltyTheme): void {
    this.theme = theme;
    this.aim.color(theme.colors.accent);
  }
  kits(striker: KitColors, keeper: KitColors): void { this.striker.colors(striker); this.keeper.colors(keeper); }
  selectAim(aim: PenaltyAim): void { this.aim.select(aim); }
  setInteractive(enabled: boolean): void { this.aim.interactive(enabled); }
  reset(): void {
    this.keeper.show(this.art.manifest.clips['keeper-idle'], 0);
    this.keeper.offset(0, 0);
    this.striker.show(this.art.manifest.clips['striker-idle'] ?? this.art.manifest.clips['striker-kick'], 0); this.striker.sprite.alpha = 1;
    this.ball.position.copyFrom(this.art.manifest.ballOrigin); this.ballAnimation.show(0, this.art.manifest.ballRadius * 2);
    this.ball.rotation = 0; this.ball.zIndex = 30; this.net.reset();
    this.shadow.position.set(this.ball.x, this.ball.y + this.art.manifest.ballRadius); this.shadow.scale.set(1); this.shadow.alpha = .32;
    this.aim.visible(true);
  }
  idle(timeSeconds: number, reduced: boolean): void {
    this.keeper.show(this.art.manifest.clips['keeper-idle'], reduced ? 0 : timeSeconds * 1000);
    this.striker.show(this.art.manifest.clips['striker-idle'] ?? this.art.manifest.clips['striker-kick'], 0);
    this.aim.visible(true); this.aim.update(timeSeconds, reduced);
  }
  ambient(timeSeconds: number, reduced: boolean): void { this.crowd?.update(timeSeconds, reduced); }
  animate(round: PenaltyRound, frame: PenaltyFrame, reduced: boolean): void {
    this.aim.visible(false);
    const manifest = this.art.manifest, origin = manifest.ballOrigin, target = this.target(round.zone, round.aim);
    this.striker.show(manifest.clips['striker-kick'], reduced ? this.contactMs : frame.elapsedMs);
    this.striker.sprite.alpha = reduced ? 0 : Math.max(0, 1 - Math.max(0, frame.elapsedMs - this.contactMs - 500) / 250);
    const direction = round.keeperZone % 3;
    const clip = manifest.clips[direction === 1 ? round.keeperZone < 3 ? 'keeper-center-high' : 'keeper-center-low'
      : round.keeperZone < 3 ? 'keeper-left-high' : 'keeper-left-low'];
    const offset = round.aim && round.outcome === 'save' ? keeperAimOffset(clip, this.width, direction === 2, target) : { x: 0, y: 0 };
    const pose = sampleKeeperPose(clip, frame.flight, frame.afterImpactMs, this.width, direction === 2, reduced, offset);
    this.keeper.show(clip, pose.elapsedMs, direction === 2);
    this.keeper.offset(pose.offset.x, pose.offset.y);
    const ball = sampleKeeperBall(clip, { origin, target, goalFloorY: manifest.goal.y + manifest.goal.height,
      radiusPx: manifest.ballRadius, progress: frame.flight, flightDurationMs: frame.flightDurationMs,
      afterImpactMs: frame.afterImpactMs, outcome: round.outcome, reducedMotion: reduced,
      physics: this.theme.penalties?.ballPhysics ?? DEFAULT_BALL_PHYSICS }, this.width, direction === 2, offset);
    this.ball.position.set(ball.x, ball.y); this.ballAnimation.show(ball.spinRadians, ball.radiusPx * 2);
    this.ball.zIndex = frame.impact && round.outcome === 'goal' ? 10 : 30;
    this.shadow.position.set(ball.shadowX, ball.shadowY); this.shadow.scale.set(ball.shadowScale); this.shadow.alpha = ball.shadowAlpha;
    if (frame.impact && round.outcome === 'goal') {
      this.net.impact(target, frame.afterImpactMs, reduced);
      if (!reduced) this.crowd?.celebrate(round.id);
    }
    else this.net.reset();
  }
  destroy(): void { this.keeper.destroy(); this.striker.destroy(); this.net.destroy(); this.crowd?.destroy(); this.root.destroy({ children: true }); }
}
