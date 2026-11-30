/** Startup completes only after authoritative recovery and authenticated realtime. */
export interface StartupObserver {
  readonly complete: boolean;
  sessionReady(): void;
  connection(connected: boolean): void;
  failed(): void;
}
