import type { StadiumSound } from '../../themes/soundSchema';
import type { AudioSynth } from './AudioSynth';

type Cue = keyof StadiumSound;
type Slot = 'ambient' | 'cheer' | 'impact';
const slotFor = (cue: Cue): Slot => cue === 'ambient' || cue === 'cheer' ? cue : 'impact';
interface Voice { readonly source: AudioBufferSourceNode; readonly gain: GainNode }

/** At most three native sample sources; preparation never queues a late kick or goal. */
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

  attach(synth: AudioSynth): Promise<void> { this.synth = synth; return this.configure(this.config); }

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

  update(audible: boolean): void {
    if (!audible) { this.stop(); return; }
    if (!this.voices.has('ambient')) this.play('ambient');
  }

  play(cue: Cue, durationMs?: number): boolean {
    const synth = this.synth, sample = this.config?.[cue];
    const buffer = sample ? this.decoded.get(sample.src) : undefined;
    if (!this.ready || !synth || synth.context.state !== 'running' || !sample || !buffer || sample.volume === 0) return false;
    if (durationMs !== undefined && (!Number.isFinite(durationMs) || durationMs <= 0)) return false;
    this.stop(cue);
    const slot = slotFor(cue);
    const source = synth.context.createBufferSource(), gain = synth.context.createGain();
    source.buffer = buffer; source.playbackRate.value = sample.rate; source.loop = cue === 'ambient';
    const now = synth.context.currentTime;
    gain.gain.setValueAtTime(cue === 'ambient' ? 0 : sample.volume, now);
    if (cue === 'ambient') gain.gain.linearRampToValueAtTime(sample.volume, now + .25);
    source.connect(gain).connect(synth.effectsOutput);
    const voice = { source, gain }; this.voices.set(slot, voice);
    source.onended = () => { if (this.voices.get(slot) === voice) this.voices.delete(slot); this.release(voice); };
    source.start(now);
    if (cue !== 'ambient') {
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
