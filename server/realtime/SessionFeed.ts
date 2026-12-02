export interface SessionFeed {
  /** Only confirmed revisions are emitted. The caller owns the returned cleanup. */
  subscribe(sessionId: string, changed: (revision: number) => void, failed: () => void, refresh?: () => void): () => void;
}
