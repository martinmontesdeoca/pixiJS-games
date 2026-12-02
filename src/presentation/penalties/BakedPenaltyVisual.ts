import { Container, Graphics, Sprite } from 'pixi.js';
import type { PenaltyAim, PenaltyRound } from '../../../shared/penalties';
import type { PenaltyFrame } from '../../application/penalties/penaltyTimeline';
import type { LoadedPenaltyArt } from '../../themes/PenaltyArtLoader';
import type { ArtClip, KitColors } from '../../themes/penaltyArt';
import type { PenaltyTheme } from '../../themes/penaltyTheme';
import type { PenaltyVisual } from './PenaltyVisual';
import { BakedActor } from './BakedActor';
import { BakedBall } from './BakedBall';
import { DEFAULT_BALL_PHYSICS } from '../../application/penalties/ballTrajectory';
import type { BallTrajectoryInput } from '../../application/penalties/ballTrajectory';
import { keeperAimOffset, keeperFieldOffset, keeperInterception, sampleKeeperBall, sampleKeeperPose, selectKeeperSaveClip } from '../../application/penalties/keeperPresentation';
import type { KeeperOffset } from '../../application/penalties/keeperPresentation';
import { clipFrame } from '../../application/penalties/penaltyTimeline';
import { aimToPoint } from '../../application/penalties/penaltyAim';
import { GoalAim } from './GoalAim';
import { GoalNet } from './GoalNet';
import { StadiumCrowd } from './StadiumCrowd';
import { PenaltyFieldBackdrop } from './PenaltyFieldBackdrop';
import { PenaltyStandExtension } from './PenaltyStandExtension';
import { penaltyPortrait } from './penaltyPortrait';

interface KeeperPlan {
  roundId: string; flightDurationMs: number; reducedMotion: boolean;
  clip: ArtClip; mirror: boolean; offset: KeeperOffset;
}

export class BakedPenaltyVisual implements PenaltyVisual {
  readonly root = new Container({ sortableChildren: true });
  private readonly pitch = new Container({ sortableChildren: true });
  readonly width: number; readonly height: number; readonly contactMs: number;
  private readonly keeper: BakedActor;
  private readonly striker: BakedActor;
  private readonly ball: Sprite;
  private readonly ballAnimation: BakedBall;
  private readonly net: GoalNet;
  private readonly crowd: StadiumCrowd | undefined;
  private readonly shadow = new Graphics().ellipse(0, 0, 28, 9).fill({ color: '#000000', alpha: .3 });
  private readonly keeperShadow = new Graphics().ellipse(0, 0, 25, 5).fill('#000000');
  private readonly keeperFloorY: number;
  private readonly aim: GoalAim;
  private readonly backdrop: PenaltyFieldBackdrop;
  private readonly stands: PenaltyStandExtension;
  private readonly foreground: PenaltyFieldBackdrop | undefined;
  private readonly strikerLayer = new Container();
  private readonly ballLayer = new Container();
  private readonly shadowLayer = new Container();
  private extraHeight = 0;
  private keeperPlan: KeeperPlan | undefined;
  constructor(private readonly art: LoadedPenaltyArt, private theme: PenaltyTheme, select: (aim: PenaltyAim) => void) {
    const manifest = art.manifest;
    this.width = manifest.width; this.height = manifest.height;
    this.keeperFloorY = keeperInterception({ origin: manifest.ballOrigin, target: manifest.ballOrigin,
      goalFloorY: manifest.goal.y + manifest.goal.height, radiusPx: manifest.ballRadius,
      progress: 1, flightDurationMs: 0, afterImpactMs: 0, outcome: 'save', reducedMotion: true }).shadowY;
    const kick = manifest.clips['striker-kick'];
    this.contactMs = (kick.contactFrame ?? 0) * 1000 / kick.fps;
    const splitY = manifest.goal.y + manifest.goal.height;
    this.stands = new PenaltyStandExtension(art.crowd ?? art.background, this.width, manifest.goal.y, art.crowd ? manifest.crowd : undefined);
    this.root.addChild(this.stands.root, this.pitch);
    this.backdrop = new PenaltyFieldBackdrop(art.background, this.width, splitY); this.backdrop.resize(this.height);
    this.net = new GoalNet(art.net, manifest.goal);
    this.keeper = new BakedActor(art); this.keeper.sprite.zIndex = 25;
    this.striker = new BakedActor(art); this.striker.sprite.zIndex = 40;
    this.ballAnimation = new BakedBall(art); this.ball = this.ballAnimation.sprite;
    this.ball.zIndex = 30; this.shadow.zIndex = 8;
    this.keeperShadow.zIndex = 9;
    this.strikerLayer.zIndex = 40; this.ballLayer.zIndex = 30; this.shadowLayer.zIndex = 8;
    this.strikerLayer.addChild(this.striker.sprite); this.ballLayer.addChild(this.ball); this.shadowLayer.addChild(this.shadow);
    this.pitch.addChild(this.backdrop.root, this.shadowLayer, this.keeperShadow, this.ballLayer, this.net.mesh, this.keeper.sprite, this.strikerLayer);
    if (manifest.crowd && art.crowd) {
      this.crowd = new StadiumCrowd(art.crowd, manifest.crowd); this.pitch.addChild(this.crowd.root);
    }
    if (art.foreground) {
      this.foreground = new PenaltyFieldBackdrop(art.foreground, this.width, splitY);
      this.foreground.root.zIndex = 2; this.foreground.resize(this.height); this.pitch.addChild(this.foreground.root);
    }
    this.aim = new GoalAim(manifest.goal, select); this.pitch.addChild(this.aim.root);
    this.applyTheme(theme); this.reset();
  }
  target(zone: number, aim?: PenaltyAim): { x: number; y: number } {
    const point = this.targetPoint(zone, aim);
    return { x: point.x, y: point.y + this.pitch.y };
  }
  private targetPoint(zone: number, aim?: PenaltyAim) {
    if (aim) return aimToPoint(aim, this.art.manifest.goal);
    const target = this.art.manifest.targets?.[zone];
    if (target) return target;
    const goal = this.art.manifest.goal;
    return { x: goal.x + goal.width * (.17 + zone % 3 * .33), y: goal.y + goal.height * (zone < 3 ? .28 : .76) };
  }
  get celebrationDurationMs(): number { return this.art.manifest.crowd?.celebrateMs ?? this.theme.penalties?.celebrateMs ?? 1250; }
  resultAnchor(): { x: number; y: number } {
    const goal = this.art.manifest.goal;
    return { x: goal.x + goal.width / 2, y: Math.max(35, goal.y + this.pitch.y - 80) };
  }
  applyTheme(theme: PenaltyTheme): void {
    this.theme = theme;
    this.aim.color(theme.colors.accent);
  }
  kits(striker: KitColors, keeper: KitColors): void { this.striker.colors(striker); this.keeper.colors(keeper); }
  selectAim(aim: PenaltyAim): void { this.aim.select(aim); }
  resize(height: number): void {
    const framing = penaltyPortrait(this.height, height);
    this.extraHeight = framing.shotExtensionPx; this.pitch.y = framing.stadiumExtensionPx;
    this.stands.resize(framing.stadiumExtensionPx);
    this.backdrop.resize(framing.pitchHeight); this.foreground?.resize(framing.pitchHeight);
    this.strikerLayer.y = this.extraHeight;
  }
  setInteractive(enabled: boolean): void { this.aim.interactive(enabled); }
  reset(): void {
    this.keeperPlan = undefined;
    this.idleKeeper(0);
    this.striker.show(this.art.manifest.clips['striker-idle'] ?? this.art.manifest.clips['striker-kick'], 0); this.striker.sprite.alpha = 1;
    this.ball.position.copyFrom(this.art.manifest.ballOrigin); this.ballAnimation.show(0, this.art.manifest.ballRadius * 2);
    this.ball.rotation = 0; this.ball.zIndex = 30; this.net.reset();
    this.shadow.position.set(this.ball.x, this.ball.y + this.art.manifest.ballRadius); this.shadow.scale.set(1); this.shadow.alpha = .32;
    this.aim.visible(true);
    this.moveBall(0); this.ballLayer.zIndex = 30;
  }
  idle(timeSeconds: number, reduced: boolean): void {
    this.idleKeeper(reduced ? 0 : timeSeconds * 1000);
    this.striker.show(this.art.manifest.clips['striker-idle'] ?? this.art.manifest.clips['striker-kick'], 0);
    this.aim.visible(true); this.aim.update(timeSeconds, reduced);
    this.moveBall(0);
  }
  ambient(timeSeconds: number, reduced: boolean): void { this.crowd?.update(timeSeconds, reduced); }
  private idleKeeper(elapsedMs: number): void {
    const clip = this.art.manifest.clips['keeper-idle'];
    const ground = clip.groundPositions?.[clipFrame(elapsedMs, clip.fps, clip.frames.length, true)];
    this.keeper.show(clip, elapsedMs); this.keeper.offset(0, ground ? this.keeperFloorY - ground.y : 0);
    this.keeperShadow.visible = !!ground;
    if (ground) { this.keeperShadow.position.set(ground.x, this.keeperFloorY); this.keeperShadow.scale.set(1); this.keeperShadow.alpha = .23; }
  }
  private keeperFor(round: PenaltyRound, trajectory: BallTrajectoryInput): KeeperPlan {
    const previous = this.keeperPlan;
    if (previous?.roundId === round.id && previous.flightDurationMs === trajectory.flightDurationMs
      && previous.reducedMotion === trajectory.reducedMotion) return previous;
    const direction = round.keeperZone % 3, center = direction === 1, mirror = direction === 2;
    const clips = this.art.manifest.clips;
    const high = clips[center ? 'keeper-center-high' : 'keeper-left-high'];
    const low = clips[center ? 'keeper-center-low' : 'keeper-left-low'];
    const contact = keeperInterception(trajectory);
    const clip = round.outcome === 'save' ? selectKeeperSaveClip(high, low, center, contact.y)
      : round.keeperZone < 3 ? high : low;
    const offset = round.outcome === 'save' ? keeperAimOffset(clip, this.width, mirror, contact, contact.shadowY)
      : keeperFieldOffset(clip, contact.shadowY);
    this.keeperPlan = { roundId: round.id, flightDurationMs: trajectory.flightDurationMs,
      reducedMotion: trajectory.reducedMotion, clip, mirror, offset };
    return this.keeperPlan;
  }
  animate(round: PenaltyRound, frame: PenaltyFrame, reduced: boolean): void {
    this.aim.visible(false);
    const manifest = this.art.manifest, origin = manifest.ballOrigin, target = this.targetPoint(round.zone, round.aim);
    this.striker.show(manifest.clips['striker-kick'], reduced ? this.contactMs : frame.elapsedMs);
    this.striker.sprite.alpha = reduced ? 0 : Math.max(0, 1 - Math.max(0, frame.elapsedMs - this.contactMs - 500) / 250);
    const trajectory: BallTrajectoryInput = { origin, target, goalFloorY: manifest.goal.y + manifest.goal.height,
      radiusPx: manifest.ballRadius, progress: frame.flight, flightDurationMs: frame.flightDurationMs,
      afterImpactMs: frame.afterImpactMs, outcome: round.outcome, reducedMotion: reduced,
      physics: this.theme.penalties?.ballPhysics ?? DEFAULT_BALL_PHYSICS };
    const { clip, mirror, offset } = this.keeperFor(round, trajectory);
    const pose = sampleKeeperPose(clip, frame.flight, frame.afterImpactMs, this.width, mirror, reduced, offset);
    this.keeper.show(clip, pose.elapsedMs, mirror);
    this.keeper.offset(pose.offset.x, pose.offset.y);
    this.keeperShadow.visible = !!pose.ground;
    if (pose.ground) {
      const source = manifest.frames[clip.frames[pose.frameIndex] ?? ''];
      const bottom = source ? source.offset.y + source.height + pose.offset.y : pose.ground.y;
      const lift = Math.max(0, pose.ground.y - bottom);
      this.keeperShadow.position.set(pose.ground.x, pose.ground.y);
      this.keeperShadow.scale.set(1 + Math.min(1, lift / 120) * .2);
      this.keeperShadow.alpha = .23 / (1 + lift / 45);
    }
    const ball = sampleKeeperBall(clip, trajectory, this.width, mirror, offset);
    this.ball.position.set(ball.x, ball.y); this.ballAnimation.show(ball.spinRadians, ball.radiusPx * 2);
    this.ball.zIndex = frame.impact && round.outcome === 'goal' ? 10 : 30;
    this.ballLayer.zIndex = this.ball.zIndex; this.moveBall(frame.flight);
    this.shadow.position.set(ball.shadowX, ball.shadowY); this.shadow.scale.set(ball.shadowScale); this.shadow.alpha = ball.shadowAlpha;
    if (frame.impact && round.outcome === 'goal') {
      this.net.impact(target, frame.afterImpactMs, reduced);
      if (!reduced) this.crowd?.celebrate(round.id);
    }
    else this.net.reset();
  }
  private moveBall(flight: number): void {
    const y = this.extraHeight * (1 - Math.min(1, Math.max(0, flight)));
    this.ballLayer.y = y; this.shadowLayer.y = y;
  }
  destroy(): void {
    this.keeper.destroy(); this.striker.destroy(); this.net.destroy(); this.crowd?.destroy();
    this.root.destroy({ children: true }); this.backdrop.destroy(); this.foreground?.destroy(); this.stands.destroy();
  }
}
