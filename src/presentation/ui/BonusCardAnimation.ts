export interface ChestPose {
  liftPx: number; angleDeg: number; scaleX: number; scaleY: number;
  lidAngleDeg: number; lidLiftPx: number; glow: number;
}
export interface ChestMotionTarget { paint(pose: Readonly<ChestPose>): void }
export interface BonusCardAnimation {
  sync(roundId: string, pickedIndices: readonly number[]): void;
  focus(index: number | null): void;
  update(deltaMs: number, reducedMotion: boolean): void;
  pause(): void;
  destroy(): void;
}
