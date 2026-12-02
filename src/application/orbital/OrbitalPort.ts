import type { OrbitalCashout, OrbitalLaunch, OrbitalSnapshot } from '../../../shared/orbital';

export type OrbitalIntent = { readonly walletRef: string } & (
  { readonly kind: 'launch'; readonly command: OrbitalLaunch } | { readonly kind: 'cashout'; readonly command: OrbitalCashout });
export interface OrbitalClient {
  snapshot(): Promise<OrbitalSnapshot>;
  launch(command: OrbitalLaunch): Promise<OrbitalSnapshot>;
  cashout(command: OrbitalCashout): Promise<OrbitalSnapshot>;
}
export interface OrbitalIntents { read(): OrbitalIntent | undefined; save(intent: OrbitalIntent): void; clear(): void }
export type OrbitalState = { readonly phase: 'loading' } | { readonly phase: 'ready' | 'flying' | 'requesting' | 'recovering'; readonly snapshot: OrbitalSnapshot }
  | { readonly phase: 'error'; readonly code: string; readonly snapshot?: OrbitalSnapshot };
