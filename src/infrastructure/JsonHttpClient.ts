import { errorSchema } from '../../shared/protocol';

export class ApiError extends Error {
  constructor(readonly code: string, message: string, readonly status: number) { super(message); }
}

/** Shared cookie transport. Economic callers retain the same idempotency key on every retry. */
export class JsonHttpClient {
  private readonly pending = new Set<AbortController>();
  private disposed = false;
  destroy(): void { this.disposed = true; this.pending.forEach((request) => request.abort()); }

  async request<T>(path: string, decode: (data: unknown) => T, body?: unknown, retry = true): Promise<T> {
    if (!/^\/api\/[a-z0-9/-]+$/.test(path)) throw new Error('Invalid API path');
    for (let attempt = 0; attempt < 2; attempt++) {
      if (this.disposed) throw new DOMException('Client disposed', 'AbortError');
      const controller = new AbortController(); this.pending.add(controller);
      const timer = setTimeout(() => controller.abort(), 7000);
      try {
        const response = await fetch(path, { method: body === undefined ? 'GET' : 'POST',
          credentials: 'same-origin', signal: controller.signal,
          headers: body === undefined ? {} : { 'Content-Type': 'application/json', 'X-Game-Client': 'neon-vault-v1' },
          ...(body === undefined ? {} : { body: JSON.stringify(body) }) });
        const data: unknown = await response.json();
        if (!response.ok) {
          const parsed = errorSchema.safeParse(data);
          throw new ApiError(parsed.success ? parsed.data.error.code : 'HTTP_ERROR', parsed.success ? parsed.data.error.message : 'Communication error', response.status);
        }
        return decode(data);
      } catch (error) {
        const transient = error instanceof TypeError || (error instanceof DOMException && error.name === 'AbortError') || (error instanceof ApiError && error.status >= 500);
        if (this.disposed || !retry || !transient || attempt === 1) throw error;
      } finally { clearTimeout(timer); this.pending.delete(controller); }
      await new Promise((resolve) => setTimeout(resolve, 250 + Math.random() * 200));
    }
    throw new Error('Response unavailable');
  }
}
