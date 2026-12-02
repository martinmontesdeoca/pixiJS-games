import type { RaceSoundCue } from '../../themes/soundSchema';
import type { RaceFrame } from './RaceScene';
interface RaceAudioPort { racing(cue: RaceSoundCue): void; setMode(mode: 'idle' | 'spinning'): void; gallop?(runnersRemaining: number): void }

/** Edge-triggered effects on the scene ticker. Recovery never replays missed countdowns. */
export class RaceAudio {
  private roundId = '';
  private phase = 'gates';
  private signal = '';
  private finished = false;
  private elapsedMs = 0;
  private lastCreditAtMs = -Infinity;
  private lastCreditMinor = 0;
  private creditEnded = false;
  constructor(private readonly sound: RaceAudioPort, private readonly countIntervalMs: number) {}
  interact(cue: 'select' | 'bet'): void { this.sound.racing(cue); }
  frame(frame: RaceFrame, deltaMs: number): void {
    if (frame.roundId !== this.roundId) {
      this.roundId = frame.roundId; this.phase = 'gates'; this.signal = ''; this.finished = false;
      this.lastCreditAtMs = -Infinity; this.lastCreditMinor = 0; this.creditEnded = false;
    }
    this.elapsedMs += Math.min(50, Math.max(0, deltaMs));
    const phase = frame.sequence.phase, start = frame.startSignal;
    this.sound.setMode(phase === 'racing' || phase === 'runout' ? 'spinning' : 'idle');
    this.sound.gallop?.(phase === 'racing' ? frame.runnersRemaining ?? 6 : 0);
    const signal = start.kind === 'countdown' ? `countdown${start.value}` : start.kind;
    if (signal !== this.signal) {
      if (start.kind === 'countdown') this.sound.racing(`countdown${start.value}`);
      else if (start.kind === 'go') this.sound.racing('start');
      this.signal = signal;
    }
    if (!this.finished && frame.progress >= 1 && this.phase === 'racing' && (phase === 'racing' || phase === 'runout')) {
      this.sound.racing('finish'); this.finished = true;
    }
    if (phase !== this.phase) {
      if (phase === 'photo') this.sound.racing('photo');
      else if (phase === 'celebration') this.sound.racing('win');
      else if (phase === 'result') this.sound.racing('loss');
      else if (phase === 'reset') this.sound.racing('reset');
      this.phase = phase;
    }
  }
  count(amountMinor: number, complete: boolean): void {
    if (this.creditEnded) return;
    if (complete && amountMinor > 0) { this.sound.racing('creditEnd'); this.creditEnded = true; return; }
    if (amountMinor <= this.lastCreditMinor) return;
    this.lastCreditMinor = amountMinor;
    if (this.elapsedMs - this.lastCreditAtMs < this.countIntervalMs) return;
    this.lastCreditAtMs = this.elapsedMs; this.sound.racing('credit');
  }
}
