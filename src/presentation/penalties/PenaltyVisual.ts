import type { Container } from 'pixi.js';
import type { PenaltyAim, PenaltyRound } from '../../../shared/penalties';
import type { PenaltyFrame } from '../../application/penalties/penaltyTimeline';
import type { PenaltyTheme } from '../../themes/penaltyTheme';
import type { KitColors } from '../../themes/penaltyArt';

/** The visual presents a settled round and normalized aim without resolving outcomes. */
export interface PenaltyVisual {
  readonly root: Container;
  readonly width: number;
  readonly height: number;
  readonly contactMs: number;
  readonly celebrationDurationMs: number;
  resize?(height: number): void;
  resultAnchor?(): { x: number; y: number };
  target(zone: number, aim?: PenaltyAim): { x: number; y: number };
  applyTheme(theme: PenaltyTheme): void;
  kits(striker: KitColors, keeper: KitColors): void;
  selectAim(aim: PenaltyAim): void;
  setInteractive(enabled: boolean): void;
  reset(): void;
  ambient(timeSeconds: number, reduced: boolean): void;
  idle(timeSeconds: number, reduced: boolean): void;
  animate(round: PenaltyRound, frame: PenaltyFrame, reduced: boolean): void;
  destroy(): void;
}
