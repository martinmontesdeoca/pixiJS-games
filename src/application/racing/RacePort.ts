import type { RaceBet, RaceSnapshot } from '../../../shared/racing';
export interface RaceClient { snapshot(): Promise<RaceSnapshot>; bet(command: RaceBet): Promise<RaceSnapshot> }
export interface RaceIntent { readonly walletRef: string; readonly command: RaceBet }
export interface RaceIntents { read(): RaceIntent | undefined; save(intent: RaceIntent): void; clear(): void }
export type RaceState = { readonly phase: 'loading' }
  | { readonly phase: 'ready' | 'racing' | 'requesting' | 'recovering'; readonly snapshot: RaceSnapshot }
  | { readonly phase: 'error'; readonly code: string; readonly snapshot?: RaceSnapshot };
