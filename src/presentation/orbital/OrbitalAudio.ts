import type { OrbitalSnapshot } from '../../../shared/orbital';
import type { OrbitalSoundCue } from '../../themes/soundSchema';
interface OrbitalAudioPort { orbital(cue: OrbitalSoundCue): void; setMode(mode: 'idle' | 'spinning'): void; flight(progress: number): void }
const MILESTONES = [150, 200, 300, 500, 1000, 2000] as const;

/** Presentation cues follow confirmed round transitions and the existing scene clock. */
export class OrbitalAudio {
  private roundId = '';
  private status = '';
  private countdown = -1;
  private inFlight = false;
  private milestone = 0;
  constructor(private readonly sound: OrbitalAudioPort) {}
  restore(snapshot: OrbitalSnapshot): void {
    const round = snapshot.round;
    if (round?.id !== this.roundId) {
      this.roundId = round?.id ?? ''; this.countdown = -1; this.inFlight = false; this.milestone = 0;
    } else if (this.status === 'flying' && round && round.status !== 'flying') {
      this.sound.orbital(round.status === 'cashed' ? 'cashout' : 'crash');
    }
    this.status = round?.status ?? '';
    if (this.status !== 'flying') this.sound.setMode('idle');
  }
  frame(multiplierHundredths: number, countdownSeconds: number, elapsedSeconds: number): void {
    if (this.status !== 'flying') return;
    if (countdownSeconds > 0) {
      if (countdownSeconds !== this.countdown) this.sound.orbital('countdown');
      this.countdown = countdownSeconds; this.sound.setMode('idle'); return;
    }
    const reached = MILESTONES.filter((value) => multiplierHundredths >= value).length;
    if (!this.inFlight) {
      if (this.countdown > 0 || elapsedSeconds <= .35) this.sound.orbital('launch');
      this.inFlight = true; this.milestone = reached;
    } else if (reached > this.milestone) this.sound.orbital('milestone');
    this.milestone = Math.max(this.milestone, reached);
    this.sound.flight(Math.log(Math.max(100, multiplierHundredths) / 100) / Math.log(20));
    this.sound.setMode('spinning');
  }
}
