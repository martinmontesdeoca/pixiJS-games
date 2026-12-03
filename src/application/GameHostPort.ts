import type { HostCommandStatus } from '../../shared/hostProtocol';
export interface GameHostControls {
  mute(): Promise<HostCommandStatus>;
  language(code: string): Promise<HostCommandStatus>;
}
export interface GameHostPort {
  bind(controls: GameHostControls): () => void;
  audioChanged(enabled: boolean): void;
  localeChanged(code: string): void;
}
