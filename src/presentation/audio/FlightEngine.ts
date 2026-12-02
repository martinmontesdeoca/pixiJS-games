import type { FlightEngineConfig } from '../../themes/soundSchema';
import type { AudioSynth } from './AudioSynth';

interface EngineVoice {
  readonly noise: AudioBufferSourceNode;
  readonly body: OscillatorNode;
  readonly turbine: OscillatorNode;
  readonly filter: BiquadFilterNode;
  readonly mix: GainNode;
  readonly bodyGain: GainNode;
  readonly turbineGain: GainNode;
}

/** Three continuous sources on the shared effects bus, driven by the scene clock. */
export class FlightEngine {
  private voice: EngineVoice | undefined;
  private noiseBuffer: AudioBuffer | undefined;
  update(synth: AudioSynth, config: FlightEngineConfig, progress: number): void {
    const power = Math.min(1, Math.max(0, progress)), now = synth.context.currentTime;
    const voice = this.voice ?? this.start(synth, config);
    voice.mix.gain.setTargetAtTime(config.volume * (.72 + power * .28), now, .15);
    voice.filter.frequency.setTargetAtTime(config.filterHz * (.65 + power * .35), now, .18);
    const frequencyHz = config.lowHz + (config.highHz - config.lowHz) * power;
    voice.body.frequency.setTargetAtTime(frequencyHz, now, .18);
    voice.turbine.frequency.setTargetAtTime(frequencyHz * 3.03, now, .18);
  }
  stop(): void {
    const voice = this.voice; if (!voice) return;
    this.voice = undefined;
    for (const source of [voice.noise, voice.body, voice.turbine]) { source.stop(); source.disconnect(); }
    for (const node of [voice.filter, voice.mix, voice.bodyGain, voice.turbineGain]) node.disconnect();
  }
  destroy(): void { this.stop(); this.noiseBuffer = undefined; }
  private start(synth: AudioSynth, config: FlightEngineConfig): EngineVoice {
    const context = synth.context;
    if (!this.noiseBuffer) {
      const buffer = context.createBuffer(1, context.sampleRate, context.sampleRate), data = buffer.getChannelData(0);
      // Deterministic cosmetic noise, generated once; no game RNG or per-frame allocations.
      let seed = 4321;
      for (let i = 0; i < data.length; i++) { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; data[i] = seed / 2147483648 - 1; }
      this.noiseBuffer = buffer;
    }
    const noise = context.createBufferSource(), body = context.createOscillator(), turbine = context.createOscillator();
    const mix = context.createGain(), filter = context.createBiquadFilter();
    const bodyGain = context.createGain(), turbineGain = context.createGain();
    mix.gain.value = 0; filter.type = 'lowpass';
    noise.buffer = this.noiseBuffer; noise.loop = true;
    body.type = 'sawtooth'; turbine.type = 'triangle'; bodyGain.gain.value = .24; turbineGain.gain.value = .12;
    body.frequency.setValueAtTime(config.lowHz, context.currentTime);
    turbine.frequency.setValueAtTime(config.lowHz * 3.03, context.currentTime);
    filter.frequency.setValueAtTime(config.filterHz * .65, context.currentTime);
    noise.connect(filter); body.connect(bodyGain).connect(filter); turbine.connect(turbineGain).connect(filter);
    filter.connect(mix).connect(synth.effectsOutput);
    noise.start(); body.start(); turbine.start();
    const voice = { noise, body, turbine, mix, filter, bodyGain, turbineGain }; this.voice = voice; return voice;
  }
}
