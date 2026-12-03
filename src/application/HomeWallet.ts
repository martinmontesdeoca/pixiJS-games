export type HomeWalletState = { readonly status: 'loading' | 'unavailable' }
  | { readonly status: 'ready'; readonly balanceMinor: number };
interface WalletReader { session(): Promise<{ readonly balanceMinor: number }>; destroy(): void }

/** Read-only wallet projection. A failed refresh never presents a stale balance as current. */
export class HomeWallet {
  private disposed = false;
  private pending = false;
  constructor(private readonly reader: WalletReader, private readonly display: (state: HomeWalletState) => void) {}
  async refresh(): Promise<void> {
    if (this.disposed || this.pending) return;
    this.pending = true; this.display({ status: 'loading' });
    try {
      const snapshot = await this.reader.session();
      if (!this.disposed) this.display({ status: 'ready', balanceMinor: snapshot.balanceMinor });
    } catch {
      if (!this.disposed) this.display({ status: 'unavailable' });
    } finally { this.pending = false; }
  }
  destroy(): void { this.disposed = true; this.reader.destroy(); }
}
