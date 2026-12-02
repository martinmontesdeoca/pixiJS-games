import type { RaceRound } from '../../../shared/racing';
import type { RaceTheme } from '../../themes/RaceThemeLoader';
import type { RaceFrame } from './RaceScene';

export function createRunnerMotion(theme: RaceTheme): HTMLSpanElement {
  const node = document.createElement('span'); node.className = 'race-runner-motion';
  node.setAttribute('aria-hidden', 'true');
  const rows = Math.ceil(theme.atlas.totalFrames / theme.atlas.columns);
  node.style.backgroundImage = `url("${theme.atlas.src}")`;
  node.style.backgroundSize = `${theme.atlas.columns * 100}% ${rows * 100}%`;
  node.style.aspectRatio = `${theme.atlas.frameWidth}/${theme.atlas.frameHeight}`;
  return node;
}

/** Uses the scene ticker and existing runner atlas, never predicting the winner. */
export class RaceWinnerCards {
  private roundId = '';
  private elapsedMs = 0;
  private lastFrame = -1;
  private winner: HTMLButtonElement | undefined;
  constructor(private readonly cards: readonly HTMLButtonElement[], private readonly theme: RaceTheme) {}
  reset(): void {
    this.roundId = ''; this.winner = undefined; this.elapsedMs = 0; this.lastFrame = -1;
    for (const card of this.cards) { card.dataset['winner'] = 'false'; card.dataset['winnerMoving'] = 'false'; }
  }
  frame(frame: RaceFrame, round: RaceRound | null, active: boolean, deltaMs: number, reduced: boolean): void {
    if (frame.sequence.phase === 'reset' || frame.sequence.phase === 'gates') {
      if (this.roundId) this.reset();
      return;
    }
    if (this.roundId && this.roundId !== round?.id) this.reset();
    if (active && round && frame.roundId === round.id && ['celebration', 'result'].includes(frame.sequence.phase) && this.roundId !== round.id) {
      this.reset(); this.roundId = round.id;
      this.winner = this.cards[round.finishOrder[0] ?? -1];
      if (!this.winner) throw new Error('Missing official winner card');
      this.winner.dataset['winner'] = 'true';
    }
    if (!this.winner) return;
    const moving = active && !reduced && ['celebration', 'result'].includes(frame.sequence.phase);
    if (this.winner.dataset['winnerMoving'] !== String(moving)) this.winner.dataset['winnerMoving'] = String(moving);
    if (!moving || !round) return;
    this.elapsedMs += Math.max(0, Math.min(50, deltaMs));
    // Animate only the winning card, at most 24 DOM updates per second.
    const localFrame = Math.floor(this.elapsedMs / 1000 * Math.min(24, this.theme.atlas.fps)) % this.theme.atlas.frames;
    if (localFrame === this.lastFrame) return;
    this.lastFrame = localFrame;
    const appearance = this.theme.runners.find((runner) => runner.id === round.finishOrder[0]);
    if (!appearance) throw new Error('Missing official winner appearance');
    const index = appearance.frameOffset + localFrame, spec = this.theme.atlas;
    const rows = Math.ceil(spec.totalFrames / spec.columns);
    const motion = this.winner.querySelector<HTMLElement>('.race-runner-motion');
    if (motion) motion.style.backgroundPosition = `${index % spec.columns / Math.max(1, spec.columns - 1) * 100}% ${Math.floor(index / spec.columns) / Math.max(1, rows - 1) * 100}%`;
  }
}
