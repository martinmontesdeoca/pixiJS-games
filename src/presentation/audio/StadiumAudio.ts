import type { StadiumSound } from '../../themes/soundSchema';
import type { AudioSynth } from './AudioSynth';

type Cue = keyof StadiumSound;
type Slot = 'ambient' | 'cheer' | 'impact' | 'running';
const slotFor = (cue: Cue): Slot => cue === 'ambient' || cue === 'cheer' || cue === 'running' ? cue : 'impact';
interface Voice { readonly source: AudioBufferSourceNode; readonly gain: GainNode; fading?: boolean }

/** At most four native sources (three for football); no queued late contact effects. */
export class StadiumAudio {
  private synth: AudioSynth | undefined;
  private config: StadiumSound | undefined;
  private readonly encoded = new Map<string, Promise<ArrayBuffer>>();
  private readonly decoded = new Map<string, AudioBuffer>();
  private readonly voices = new Map<Slot, Voice>();
  private readonly requests = new AbortController();
  private revision = 0;
  private disposed = false;
  private ready = false;
  private runningLevel = 1;

  attach(synth: AudioSynth): Promise<void> { this.synth = synth; return this.configure(this.config); }
  get running(): boolean { return this.voices.has('running'); }

  async configure(config: StadiumSound | undefined): Promise<void> {
    this.stop(); this.config = config; this.ready = false;
    const revision = ++this.revision;
    if (!config || this.disposed) return;
    const paths = [...new Set(Object.values(config).flatMap((sample) => sample ? [sample.src] : []))];
    const files = await Promise.all(paths.map(async (path) => ({ path, bytes: await this.fetchSample(path) })));
    if (revision !== this.revision || this.disposed || !this.synth) return;
    const context = this.synth.context;
    for (const file of files) {
      if (revision !== this.revision || this.disposed) return;
      if (this.decoded.has(file.path)) continue;
      const buffer = await context.decodeAudioData(file.bytes.slice(0));
      if (revision !== this.revision || this.disposed) return;
      if (buffer.duration < .05 || buffer.duration > 8 || buffer.numberOfChannels > 2) throw new Error('Stadium sample exceeds decoded budget');
      this.decoded.set(file.path, buffer);
    }
    this.ready = revision === this.revision && !this.disposed;
    // Bound cached resources when switching to a theme with different samples.
    for (const path of this.decoded.keys()) if (!paths.includes(path)) this.decoded.delete(path);
    for (const path of this.encoded.keys()) if (!paths.includes(path)) this.encoded.delete(path);
  }

  update(audible: boolean, runningLevel = 0): void {
    if (!audible) { this.stop(); return; }
    if (!this.voices.has('ambient')) this.play('ambient');
    if (runningLevel <= 0) { this.fadeRunning(); return; }
    if (this.voices.get('running')?.fading) this.stop('running');
    if (!this.voices.has('running')) this.play('running');
    const voice = this.voices.get('running'), sample = this.config?.running;
    if (voice && sample && this.synth && runningLevel !== this.runningLevel) {
      this.runningLevel = runningLevel;
      voice.gain.gain.cancelScheduledValues(this.synth.context.currentTime);
      voice.gain.gain.setTargetAtTime(sample.volume * runningLevel, this.synth.context.currentTime, .16);
    }
  }

  play(cue: Cue, durationMs?: number): boolean {
    const synth = this.synth, sample = this.config?.[cue];
    const buffer = sample ? this.decoded.get(sample.src) : undefined;
    if (!this.ready || !synth || synth.context.state !== 'running' || !sample || !buffer || sample.volume === 0) return false;
    if (durationMs !== undefined && (!Number.isFinite(durationMs) || durationMs <= 0)) return false;
    this.stop(cue);
    const slot = slotFor(cue);
    const source = synth.context.createBufferSource(), gain = synth.context.createGain();
    const looping = cue === 'ambient' || cue === 'running';
    source.buffer = buffer; source.playbackRate.value = sample.rate; source.loop = looping;
    const now = synth.context.currentTime;
    gain.gain.setValueAtTime(looping ? 0 : sample.volume, now);
    if (looping) gain.gain.linearRampToValueAtTime(sample.volume, now + (cue === 'running' ? .45 : .15));
    if (cue === 'running') this.runningLevel = 1;
    source.connect(gain).connect(synth.effectsOutput);
    const voice = { source, gain }; this.voices.set(slot, voice);
    source.onended = () => { if (this.voices.get(slot) === voice) this.voices.delete(slot); this.release(voice); };
    source.start(now);
    if (!looping) {
      const durationSeconds = durationMs === undefined ? buffer.duration / sample.rate : Math.min(4, durationMs / 1000);
      if (cue === 'cheer') source.loop = true;
      gain.gain.setValueAtTime(sample.volume, now + Math.max(0, durationSeconds - .3));
      gain.gain.linearRampToValueAtTime(0, now + durationSeconds);
      source.stop(now + durationSeconds);
    }
    return true;
  }

  stop(cue?: Cue): void {
    for (const [name, voice] of this.voices) {
      if (cue && name !== slotFor(cue)) continue;
      this.voices.delete(name); voice.source.onended = null; voice.source.stop(); this.release(voice);
    }
  }
  private fadeRunning(): void {
    const voice = this.voices.get('running'), now = this.synth?.context.currentTime;
    if (!voice || voice.fading || now === undefined) return;
    voice.fading = true; voice.gain.gain.cancelScheduledValues(now);
    voice.gain.gain.setTargetAtTime(0, now, .15); voice.source.stop(now + .65);
  }
  destroy(): void {
    if (this.disposed) return;
    this.disposed = true; this.revision++; this.requests.abort(); this.stop();
    this.encoded.clear(); this.decoded.clear(); this.synth = undefined;
  }
  private release(voice: Voice): void { voice.source.disconnect(); voice.gain.disconnect(); }
  private fetchSample(path: string): Promise<ArrayBuffer> {
    const cached = this.encoded.get(path); if (cached) return cached;
    const pending = (async () => {
      const response = await fetch(path, { signal: AbortSignal.any([this.requests.signal, AbortSignal.timeout(8000)]) });
      if (!response.ok) throw new Error(`Stadium sample unavailable (${response.status})`);
      if (Number(response.headers.get('content-length')) > 128_000) throw new Error('Stadium sample exceeds download budget');
      const bytes = await response.arrayBuffer();
      if (bytes.byteLength > 128_000) throw new Error('Stadium sample exceeds download budget');
      return bytes;
    })();
    this.encoded.set(path, pending); return pending;
  }
}
