import type { AudioChannel, MusicTrack, SoundConfig, SoundRecipe } from '../../themes/soundSchema';

interface Voice { oscillator: OscillatorNode; gain: GainNode; filter: BiquadFilterNode; group: string; channel: AudioChannel }

/** Bounded native audio graph; no downloaded samples, timer or animation loop. */
export class AudioSynth {
  private readonly master: GainNode;
  private readonly limiter: DynamicsCompressorNode;
  private readonly music: GainNode;
  private readonly channels: Record<AudioChannel, GainNode>;
  private readonly voices = new Set<Voice>();

  constructor(readonly context: AudioContext) {
    this.master = context.createGain();
    this.music = context.createGain();
    this.channels = { effects: context.createGain(), 'music-base': context.createGain(), 'music-bonus': context.createGain() };
    this.channels.effects.connect(this.master);
    this.channels['music-base'].connect(this.music);
    this.channels['music-bonus'].connect(this.music);
    this.music.connect(this.master);
    this.channels['music-bonus'].gain.value = 0;
    this.limiter = context.createDynamicsCompressor();
    this.limiter.threshold.value = -12;
    this.limiter.knee.value = 12;
    this.limiter.ratio.value = 6;
    this.limiter.attack.value = 0.003;
    this.limiter.release.value = 0.18;
    this.master.connect(this.limiter).connect(context.destination);
  }

  configure(config: SoundConfig): void { this.master.gain.setValueAtTime(config.masterVolume, this.context.currentTime); }
  /** Borrowed effects bus: samples share the existing mixer, limiter and master volume. */
  get effectsOutput(): AudioNode { return this.channels.effects; }

  setVolumes(music: number, effects: number): void {
    this.music.gain.setTargetAtTime(music, this.context.currentTime, 0.025);
    this.channels.effects.gain.setTargetAtTime(effects, this.context.currentTime, 0.025);
  }

  crossfade(track: MusicTrack, durationMs: number): void {
    for (const name of ['base', 'bonus'] as const) {
      const gain = this.channels[`music-${name}`].gain;
      const current = gain.value;
      gain.cancelScheduledValues(this.context.currentTime);
      gain.setValueAtTime(current, this.context.currentTime);
      gain.linearRampToValueAtTime(name === track ? 1 : 0, this.context.currentTime + durationMs / 1000);
    }
  }

  play(recipe: SoundRecipe, config: SoundConfig, group: string, pitch = 1, volume = 1,
    channel: AudioChannel = 'effects', whenSeconds = this.context.currentTime): void {
    if (this.context.state !== 'running' || volume <= 0) return;
    const musicLimit = config.music?.maxVoices ?? Math.min(8, Math.floor(config.maxVoices / 2));
    const channelLimit = channel === 'effects' ? config.maxVoices - (config.music?.maxVoices ?? 0) : musicLimit;
    let channelVoices = [...this.voices].filter((voice) => (voice.channel === 'effects') === (channel === 'effects')).length;
    const maxFrequencyHz = Math.min(16000, this.context.sampleRate * 0.45);
    for (const note of recipe.notes) {
      if (this.voices.size >= config.maxVoices || channelVoices >= channelLimit) break;
      const oscillator = this.context.createOscillator();
      const gain = this.context.createGain();
      const filter = this.context.createBiquadFilter();
      const start = Math.max(this.context.currentTime, whenSeconds) + note.atMs / 1000;
      const end = start + note.durationMs / 1000;
      oscillator.type = note.wave;
      oscillator.frequency.setValueAtTime(Math.min(maxFrequencyHz, config.baseHz * note.ratio * pitch), start);
      oscillator.frequency.exponentialRampToValueAtTime(Math.min(maxFrequencyHz, config.baseHz * note.endRatio * pitch), end);
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(note.filterHz, start);
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(note.volume * volume, start + note.attackMs / 1000);
      gain.gain.exponentialRampToValueAtTime(0.0001, end);
      oscillator.connect(filter).connect(gain).connect(this.channels[channel]);
      const voice = { oscillator, gain, filter, group, channel };
      this.voices.add(voice);
      channelVoices++;
      oscillator.onended = () => this.release(voice);
      oscillator.start(start);
      oscillator.stop(end + 0.01);
    }
  }

  stop(group?: string): void {
    for (const voice of this.voices) {
      if (group && voice.group !== group) continue;
      voice.oscillator.onended = null;
      voice.oscillator.stop();
      this.release(voice);
    }
  }

  async destroy(): Promise<void> {
    this.stop();
    this.master.disconnect();
    this.music.disconnect();
    Object.values(this.channels).forEach((channel) => channel.disconnect());
    this.limiter.disconnect();
    await this.context.close();
  }

  private release(voice: Voice): void {
    this.voices.delete(voice);
    voice.oscillator.disconnect();
    voice.gain.disconnect();
    voice.filter.disconnect();
  }
}
