import type { MusicTrack, SoundConfig } from '../../themes/soundSchema';
import { AudioSynth } from './AudioSynth';

/** Musical timing uses AudioContext.currentTime; the existing ticker supplies lookahead. */
export class MusicPlayer {
  private track: MusicTrack = 'base';
  private originSeconds: number | undefined;
  private lastNowSeconds = 0;
  private cursor = 0;
  private cycle = 0;
  private readonly retiring = new Map<MusicTrack, number>();

  constructor(private readonly synth: AudioSynth, private config: SoundConfig) {}

  configure(config: SoundConfig): void { this.reset(); this.config = config; }

  setTrack(track: MusicTrack): void {
    if (this.track === track) return;
    const fadeMs = this.config.music?.crossfadeMs ?? 0;
    this.retiring.delete(track);
    this.retiring.set(this.track, this.synth.context.currentTime + fadeMs / 1000);
    this.track = track;
    this.originSeconds = undefined;
    this.synth.crossfade(track, fadeMs);
  }

  reset(): void {
    this.synth.stop('music-base'); this.synth.stop('music-bonus');
    this.originSeconds = undefined;
    this.retiring.clear();
    this.synth.crossfade(this.track, 0);
  }

  update(): void {
    const music = this.config.music;
    if (!music || this.synth.context.state !== 'running') return;
    const now = this.synth.context.currentTime;
    if (this.originSeconds !== undefined && now - this.lastNowSeconds > 0.5) this.reset();
    this.lastNowSeconds = now;
    for (const [track, until] of this.retiring) {
      if (now < until) continue;
      this.synth.stop(`music-${track}`);
      this.retiring.delete(track);
    }
    if (this.originSeconds === undefined) {
      this.originSeconds = now + 0.025;
      this.cursor = 0; this.cycle = 0;
    }
    const score = music[this.track];
    const beatSeconds = 60 / score.bpm;
    // A validated track contains <=128 events. Never replay a backlog or schedule an entire song.
    for (let scheduled = 0; scheduled < 128; scheduled++) {
      const event = score.events[this.cursor];
      if (!event) return;
      const when = this.originSeconds + (this.cycle * score.beats + event.beat) * beatSeconds;
      if (when > now + 0.12) return;
      if (when >= now - 0.02) this.synth.play(event.recipe, this.config, `music-${this.track}`, 1, music.volume, `music-${this.track}`, when);
      this.cursor++;
      if (this.cursor === score.events.length) { this.cursor = 0; this.cycle++; }
    }
  }
}
