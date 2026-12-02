import type { SoundConfig } from '../../themes/soundSchema';
import type { MusicTrack, OrbitalSoundCue, RaceSoundCue, SoundCue, SoundLoop, StadiumSound, VolumeChannel } from '../../themes/soundSchema';
import type { WinCue } from '../../application/winCues';
import { AudioSynth } from './AudioSynth';
import { MusicPlayer } from './MusicPlayer';
import { StadiumAudio } from './StadiumAudio';
import { FlightEngine } from './FlightEngine';

type SoundMode = 'idle' | 'spinning' | 'bonus' | 'penalties';
interface LoopClock { elapsedMs: number; step: number }
const clock = (): LoopClock => ({ elapsedMs: 0, step: 0 });

export class Sound {
  private synth: AudioSynth | undefined;
  private music: MusicPlayer | undefined;
  private readonly stadium = new StadiumAudio();
  private readonly engine = new FlightEngine();
  private flightProgress = 0;
  private gallopMix = 1;
  private stadiumConfig: StadiumSound | undefined;
  private musicTrack: MusicTrack = 'base';
  private musicVolume = 1;
  private effectsVolume = 1;
  private enabled = false;
  private disposed = false;
  private revision = 0;
  private mode: SoundMode = 'idle';
  private ambient = clock();
  private spinning = clock();
  private suspense = clock();
  private mysteryActive = false;
  private lastCountMinor = 0;
  private countTargetMinor = 0;
  private lastCountTime = -Infinity;
  private readonly onVisibility = (): void => {
    this.resetLoops();
    this.synth?.stop();
    this.stadium.stop();
    this.engine.stop();
    this.music?.reset();
    const context = this.synth?.context;
    if (!context || context.state === 'closed') return;
    const change = document.hidden ? context.suspend() : this.enabled ? context.resume() : Promise.resolve();
    void change.catch(() => console.warn('Audio visibility transition unavailable'));
  };

  constructor(private theme: { readonly sound: SoundConfig }) {
    document.addEventListener('visibilitychange', this.onVisibility); this.configureStadium();
  }
  get isEnabled(): boolean { return this.enabled; }
  restoreEnabled(enabled: boolean): void {
    if (this.synth) throw new Error('Restore audio preferences before unlocking');
    this.enabled = enabled;
  }
  /** Called from a trusted gesture; restoring a preference never bypasses autoplay policy. */
  async unlock(): Promise<void> {
    if (!this.enabled || this.disposed || this.synth?.context.state === 'running') return;
    if (!this.synth) {
      this.synth = new AudioSynth(new AudioContext());
      this.music = new MusicPlayer(this.synth, this.theme.sound);
      this.music.setTrack(this.musicTrack);
    }
    this.synth.configure(this.theme.sound);
    this.synth.setVolumes(this.musicVolume, this.effectsVolume);
    await this.synth.context.resume();
    await this.stadium.attach(this.synth).catch(() => this.sampleFailure());
  }

  applyTheme(theme: { readonly sound: SoundConfig }): void {
    this.synth?.stop();
    this.engine.destroy();
    this.theme = theme;
    this.synth?.configure(theme.sound);
    this.music?.configure(theme.sound);
    this.configureStadium();
    this.resetLoops();
    this.lastCountMinor = 0;
    this.play('enable');
  }

  async toggle(): Promise<boolean> {
    if (this.disposed) return false;
    const revision = ++this.revision;
    this.enabled = !this.enabled;
    this.engine.stop();
    this.synth?.stop();
    this.stadium.stop();
    this.music?.reset();
    this.resetLoops();
    if (!this.enabled) { await this.synth?.context.suspend(); return this.enabled; }
    try {
      await this.unlock();
      if (this.disposed || revision !== this.revision) return this.enabled;
      this.play('enable');
      return true;
    } catch (error) {
      if (this.disposed) return false;
      if (revision === this.revision) this.enabled = false;
      throw error;
    }
  }

  play(cue: SoundCue): void {
    if (!this.audible || this.effectsVolume === 0) return;
    if (!this.theme.sound.music) this.synth?.stop('ambient');
    this.synth?.play(this.theme.sound.cues[cue], this.theme.sound, cue);
  }

  racing(cue: RaceSoundCue): void {
    if (!this.audible || this.effectsVolume === 0) return;
    if (cue === 'finish' || cue === 'win') this.stadium.play('cheer', cue === 'win' ? 3000 : 2200);
    if (cue === 'start') {
      const sampled = this.stadium.play('start'); this.stadium.play('cheer', 1800);
      if (sampled) return;
    }
    const recipe = this.theme.sound.racing?.[cue];
    if (recipe) this.synth?.play(recipe, this.theme.sound, `race-${cue}`);
  }
  orbital(cue: OrbitalSoundCue): void {
    if (!this.audible || this.effectsVolume === 0) return;
    const recipe = this.theme.sound.orbital?.[cue];
    if (recipe) this.synth?.play(recipe, this.theme.sound, `orbital-${cue}`);
  }
  flight(progress: number): void { this.flightProgress = Number.isFinite(progress) ? Math.min(1, Math.max(0, progress)) : 0; }
  gallop(runnersRemaining: number): void {
    const mix = Number.isFinite(runnersRemaining) ? Math.min(1, Math.max(0, runnersRemaining / 6)) : 0;
    if (mix === this.gallopMix) return;
    this.gallopMix = mix;
    if (this.gallopMix === 0) this.synth?.stop('spin-loop');
  }

  penalty(cue: 'aim' | 'kick' | 'goal' | 'save', celebrationMs = 2800): void {
    if (!this.audible || this.effectsVolume === 0) return;
    if (cue === 'kick' && this.stadium.play('kick')) return;
    // The scene emits this once at ball/glove contact or the first net deformation.
    if (celebrationMs > 0 && cue === 'save' && this.stadium.play('save')) return;
    if (celebrationMs > 0 && cue === 'goal') this.stadium.play('net');
    const crowd = cue === 'goal' && celebrationMs > 0 && this.stadium.play('cheer', celebrationMs);
    const recipe = this.theme.sound.penalties?.[cue];
    if (recipe) this.synth?.play(recipe, this.theme.sound, `penalty-${cue}`, 1, crowd ? .35 : 1);
    else this.play(cue === 'goal' ? 'win' : cue === 'kick' ? 'spin' : 'pick');
  }

  setMode(mode: SoundMode): void {
    if (mode === this.mode) return;
    this.synth?.stop('spin-loop');
    this.synth?.stop('mystery-loop');
    this.synth?.stop('ambient');
    this.mode = mode;
    if (mode !== 'spinning') this.engine.stop();
    this.configureStadium();
    this.resetLoops();
    if (mode === 'bonus' || (mode === 'spinning' && this.theme.sound.orbital)) this.setMusicTrack('bonus');
    else if (mode === 'idle' || mode === 'penalties') this.setMusicTrack('base');
  }

  setVolume(channel: VolumeChannel, volume: number): void {
    if (!Number.isFinite(volume) || volume < 0 || volume > 1) throw new Error('Audio volume must be between zero and one');
    if (channel === 'music') {
      this.musicVolume = volume;
      if (volume === 0) this.music?.reset();
    } else { this.effectsVolume = volume; if (volume === 0) { this.stadium.stop(); this.engine.stop(); } }
    this.synth?.setVolumes(this.musicVolume, this.effectsVolume);
  }

  /** Driven by the scene ticker; no catch-up burst after a hidden tab or long frame. */
  update(deltaMs: number): void {
    this.stadium.update((this.mode === 'penalties' || !!this.theme.sound.racing) && this.audible && this.effectsVolume > 0,
      this.mode === 'spinning' && this.theme.sound.racing ? this.gallopMix : 0);
    if (!this.audible) return;
    const config = this.theme.sound;
    if (this.mode === 'spinning' && config.flightEngine && this.synth && this.effectsVolume > 0)
      this.engine.update(this.synth, config.flightEngine, this.flightProgress);
    if (config.music) { if (this.musicVolume > 0) this.music?.update(); }
    else {
      const ambient = this.mode === 'bonus' ? config.loops.bonus : config.loops.ambient;
      this.loop(ambient, this.ambient, deltaMs, 'ambient', ambient.intervalMs,
        this.mode === 'spinning' ? config.spinningAmbientVolume : 1);
    }
    if (this.mode === 'spinning' && !this.mysteryActive && !config.flightEngine &&
      (!config.stadium?.running || (this.gallopMix > 0 && !this.stadium.running)))
      this.loop(config.loops.spin, this.spinning, deltaMs, 'spin-loop');
  }

  mystery(deltaMs: number, progress: number): void {
    if (deltaMs === 0) {
      this.mysteryActive = false;
      this.suspense = clock();
      this.synth?.stop('mystery-loop');
      return;
    }
    if (!this.audible) return;
    if (!this.mysteryActive) this.synth?.stop('spin-loop');
    this.mysteryActive = true;
    const loop = this.theme.sound.loops.mystery;
    const intervalMs = loop.intervalMs - Math.min(1, Math.max(0, progress)) * (loop.intervalMs - loop.minIntervalMs);
    this.loop(loop, this.suspense, deltaMs, 'mystery-loop', intervalMs);
  }

  win(cue: WinCue, stage: 'symbols' | 'reveal' = 'reveal'): void {
    if (stage === 'symbols') {
      if (cue.kind !== 'total') {
        const recipe = this.theme.sound.symbolWins?.[cue.symbol];
        if (recipe && this.audible && this.effectsVolume > 0) this.synth?.play(recipe, this.theme.sound, 'symbol-win');
      }
      if (cue.kind !== 'bonus') return;
    }
    if (cue.kind === 'bonus') this.setMusicTrack('bonus');
    if (cue.kind === 'total') {
      this.synth?.stop('symbol-win');
      this.synth?.stop('line');
      this.lastCountMinor = 0; this.lastCountTime = -Infinity; this.countTargetMinor = cue.amountMinor;
    }
    this.play(cue.kind === 'bonus' ? 'bonusEnter' : cue.kind === 'line' ? 'line'
      : cue.tier === 'mega' ? 'megaWin' : cue.tier === 'big' ? 'bigWin' : 'win');
  }

  count(amountMinor: number): void {
    if (amountMinor <= this.lastCountMinor) return;
    this.lastCountMinor = amountMinor;
    const now = this.synth?.context.currentTime ?? 0;
    if (this.countTargetMinor <= 0) return;
    if (amountMinor >= this.countTargetMinor) { this.play('countEnd'); return; }
    if ((now - this.lastCountTime) * 1000 < this.theme.sound.countIntervalMs) return;
    this.lastCountTime = now;
    this.play('count');
  }

  async destroy(): Promise<void> {
    if (this.disposed) return;
    this.disposed = true;
    this.enabled = false;
    this.revision++;
    document.removeEventListener('visibilitychange', this.onVisibility);
    this.stadium.destroy();
    this.engine.destroy();
    await this.synth?.destroy();
    this.synth = undefined;
  }

  private get audible(): boolean { return this.enabled && !this.disposed && !document.hidden && this.synth?.context.state === 'running'; }
  private configureStadium(): void {
    const config = this.mode === 'penalties' || this.theme.sound.racing ? this.theme.sound.stadium : undefined;
    if (config === this.stadiumConfig) return;
    this.stadiumConfig = config;
    void this.stadium.configure(config).catch(() => this.sampleFailure());
  }
  private sampleFailure(): void { if (!this.disposed) console.warn('Stadium samples unavailable; using theme sound cues'); }
  private setMusicTrack(track: MusicTrack): void { this.musicTrack = track; this.music?.setTrack(track); }
  private resetLoops(): void { this.ambient = clock(); this.spinning = clock(); this.suspense = clock(); this.mysteryActive = false; }
  private loop(config: SoundLoop, state: LoopClock, deltaMs: number, group: string, intervalMs = config.intervalMs, volume = 1): void {
    if (group === 'ambient' ? this.musicVolume === 0 : this.effectsVolume === 0) return;
    state.elapsedMs += Math.min(50, Math.max(0, deltaMs));
    if (state.elapsedMs < intervalMs) return;
    state.elapsedMs = 0;
    const pitch = config.steps[state.step++ % config.steps.length] ?? 1;
    this.synth?.play(config.recipe, this.theme.sound, group, pitch, volume, group === 'ambient' ? 'music-base' : 'effects');
  }
}
