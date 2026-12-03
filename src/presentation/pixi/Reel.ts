import { Assets, Container, Graphics, Sprite } from 'pixi.js';
import { SYMBOLS } from '../../../shared/protocol';
import type { SymbolId } from '../../../shared/protocol';
import type { Theme } from '../../themes/schema';
import { animateSymbol } from './SymbolAnimator';
import { planReelBrake, sampleReelBrake } from './reelBrake';
import type { ReelBrake } from './reelBrake';
import { idleReelSymbols } from './idleReels';

export const REEL_WIDTH = 176;
export const CELL_HEIGHT = 140;
const PERIOD = CELL_HEIGHT * 6;
type ReelMotion = { kind: 'idle' } | { kind: 'spin' }
  | { kind: 'stop'; brake: ReelBrake; elapsedMs: number; reducedDurationMs: number };

export class Reel {
  readonly root = new Container();
  private readonly content = new Container();
  private readonly cells: Sprite[] = [];
  private readonly holders: Container[] = [];
  private readonly frame = new Graphics();
  private readonly mask = new Graphics();
  private readonly bonusHalo = new Graphics();
  private bonusHighlight = false;
  private motion: ReelMotion = { kind: 'idle' };
  private offset = 0;
  private bounceMs = 0;
  private theme: Theme;
  private target: readonly SymbolId[];
  private highlightedRows: ReadonlySet<number> | null = null;
  private speedMultiplier = 1;
  private speedPxPerMs = 0;

  constructor(theme: Theme, readonly index: number) {
    this.theme = theme;
    this.target = idleReelSymbols(index);
    this.root.addChild(this.frame, this.bonusHalo, this.content, this.mask);
    this.mask.roundRect(0, 0, REEL_WIDTH, CELL_HEIGHT * 3, 12).fill(0xffffff);
    this.content.mask = this.mask;
    for (let i = 0; i < 6; i++) {
      const cell = new Sprite();
      cell.label = 'reel-symbol';
      cell.anchor.set(0.5);
      cell.x = REEL_WIDTH / 2;
      this.cells.push(cell);
      const holder = new Container(); holder.addChild(cell); this.holders.push(holder); this.content.addChild(holder);
    }
    this.applyTheme(theme);
    this.restore(this.target);
  }

  get stopped(): boolean { return this.motion.kind === 'idle' && this.bounceMs <= 0; }
  get moving(): boolean { return this.motion.kind !== 'idle'; }
  setVerticalStretch(stretch: number): void { for (const holder of this.holders) holder.scale.y = 1 / stretch; }

  applyTheme(theme: Theme): void {
    this.theme = theme;
    this.frame.clear().roundRect(0, 0, REEL_WIDTH, CELL_HEIGHT * 3, 12).fill(theme.colors.reel);
    this.frame.roundRect(0.5, 0.5, REEL_WIDTH - 1, CELL_HEIGHT * 3 - 1, 12).stroke({ color: theme.colors.secondary, alpha: 0.2, width: 1 });
    for (let i = 1; i < 3; i++) this.frame.moveTo(12, i * CELL_HEIGHT).lineTo(REEL_WIDTH - 12, i * CELL_HEIGHT).stroke({ color: theme.colors.secondary, alpha: 0.1, width: 1 });
    this.restore(this.target);
  }

  start(): void { this.bonusHalo.visible = false; this.bonusHighlight = false; this.speedMultiplier = 1; this.speedPxPerMs = 2.6; this.highlightedRows = null; this.offset = 0; this.bounceMs = 0; this.motion = { kind: 'spin' }; }
  accelerate(multiplier: number): void { this.speedMultiplier = multiplier; }
  cancel(): void { this.restore(this.target); }

  stopAt(symbols: readonly SymbolId[], durationMs: number, mode: 'natural' | 'quick' = 'natural'): void {
    this.target = symbols;
    this.cells.forEach((cell, slot) => this.setSymbol(cell, this.symbolForSlot(slot)));
    if (this.motion.kind === 'idle') { this.restore(symbols); return; }
    if (this.motion.kind === 'stop' && (this.motion.brake.durationMs - this.motion.elapsedMs <= durationMs || this.speedPxPerMs < 0.001)) return;
    this.motion = { kind: 'stop', brake: planReelBrake(this.offset, this.speedPxPerMs, durationMs, PERIOD, mode),
      elapsedMs: 0, reducedDurationMs: durationMs };
  }

  restore(symbols: readonly SymbolId[]): void {
    this.target = symbols;
    this.motion = { kind: 'idle' };
    this.offset = 0;
    this.speedPxPerMs = 0;
    this.bounceMs = 0;
    this.content.y = 0;
    this.highlightedRows = null;
    this.bonusHighlight = false;
    this.bonusHalo.visible = false;
    this.cells.forEach((cell, slot) => this.setSymbol(cell, this.symbolForSlot(slot)));
    this.positionCells();
  }

  update(deltaMs: number, reducedMotion: boolean): boolean {
    let justStopped = false;
    if (this.motion.kind === 'spin') {
      this.speedPxPerMs = reducedMotion ? 0.9 : 2.6 * this.speedMultiplier;
      this.offset = (this.offset + deltaMs * this.speedPxPerMs) % PERIOD;
    }
    if (this.motion.kind === 'stop') {
      this.motion.elapsedMs += deltaMs;
      const sample = sampleReelBrake(this.motion.brake, this.motion.elapsedMs);
      if (!reducedMotion) { this.offset = sample.positionPx; this.speedPxPerMs = sample.speedPxPerMs; }
      const complete = reducedMotion ? this.motion.elapsedMs >= this.motion.reducedDurationMs : sample.complete;
      if (complete) { this.motion = { kind: 'idle' }; this.offset = 0; this.speedPxPerMs = 0; this.bounceMs = reducedMotion ? 0 : 180; justStopped = true; }
    }
    if (this.bounceMs > 0) {
      this.bounceMs = Math.max(0, this.bounceMs - deltaMs);
      this.content.y = Math.sin((1 - this.bounceMs / 180) * Math.PI * 2) * (this.bounceMs / 180) * 9;
    } else this.content.y = 0;
    this.positionCells();
    return justStopped;
  }

  setHighlights(rows: readonly number[] | null, bonus = false): void {
    this.highlightedRows = rows === null ? null : new Set(rows);
    this.bonusHighlight = bonus;
    this.bonusHalo.clear();
    this.bonusHalo.visible = bonus && !!rows?.length;
    if (bonus) rows?.forEach((row) => {
      const y = row * CELL_HEIGHT + CELL_HEIGHT / 2;
      this.bonusHalo.circle(REEL_WIDTH / 2, y, 59).stroke({ color: this.theme.colors.gold, width: 10, alpha: 0.12 });
      this.bonusHalo.circle(REEL_WIDTH / 2, y, 53).stroke({ color: this.theme.colors.accent, width: 2, alpha: 0.8 });
      this.bonusHalo.circle(REEL_WIDTH / 2, y, 61).stroke({ color: this.theme.colors.gold, width: 1, alpha: 0.9 });
    });
  }

  animate(timeSeconds: number, deltaMs: number, reducedMotion: boolean): void {
    this.bonusHalo.alpha = reducedMotion ? 0.65 : 0.65 + Math.sin(timeSeconds * 3) * 0.3;
    this.cells.forEach((cell, slot) => {
      const symbol = this.symbolForSlot(slot);
      const highlighted = this.highlightedRows?.has(slot - 1) ?? false;
      const targetAlpha = this.highlightedRows === null || highlighted ? 1 : 0.26;
      cell.alpha += (targetAlpha - cell.alpha) * Math.min(1, deltaMs / 110);
      if (this.motion.kind === 'idle') {
        animateSymbol(cell, this.theme.symbols[symbol], timeSeconds, slot + this.index * 0.6, highlighted, reducedMotion);
        if (highlighted && this.bonusHighlight && !reducedMotion) cell.scale.set(cell.scale.x * 1.14, cell.scale.y * 1.14);
      }
      else { cell.rotation = 0; cell.scale.set(122 * this.theme.symbols[symbol].scale / Math.max(cell.texture.width, cell.texture.height)); }
    });
  }

  private symbolForSlot(slot: number): SymbolId { return this.target[slot - 1] ?? SYMBOLS[(slot + this.index) % SYMBOLS.length] ?? 'gem'; }
  private setSymbol(cell: Sprite, symbol: SymbolId): void {
    cell.texture = Assets.get(this.theme.symbols[symbol].src);
    cell.scale.set(122 * this.theme.symbols[symbol].scale / Math.max(cell.texture.width, cell.texture.height));
  }
  private positionCells(): void {
    this.holders.forEach((holder, slot) => {
      holder.x = REEL_WIDTH / 2; holder.y = ((slot * CELL_HEIGHT + this.offset) % PERIOD) - CELL_HEIGHT / 2;
      const cell = this.cells[slot]; if (cell) cell.position.set(0, 0);
    });
  }
}
