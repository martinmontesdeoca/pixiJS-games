/** Startup waits for authoritative recovery and any connection required by that page. */
export interface StartupObserver {
  readonly complete: boolean;
  sessionReady(): void;
  connection(connected: boolean): void;
  failed(): void;
}
