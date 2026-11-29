import { errorSchema } from '../../shared/protocol';

const REQUEST_TIMEOUT_MS = 7000;
const MAX_ATTEMPTS = 2;
const RETRY_DELAY_MS = 250;
const RETRY_JITTER_MS = 200;

export class ApiError extends Error {
  constructor(readonly code: string, message: string, readonly status: number) {
    super(message);
  }
}

/** Cookie transport shared by both games; it never decides outcomes or balances. */
export class JsonHttpClient {
  private readonly pending = new Set<AbortController>();
  private readonly lifetime = new AbortController();

  /** Aborts active requests and retry delays. Safe to call more than once. */
  destroy(): void {
    this.lifetime.abort();
    this.pending.forEach((request) => request.abort());
  }

  /**
   * Requests JSON and validates it exactly once after transport succeeds.
   *
   * @param decode - Runtime validator; its failures are never retried as network errors.
   * @param retry - Permits one transient retry. Economic callers must reuse the same
   * idempotency key and payload; non-idempotent commands must pass false.
   * @throws An API, transport, cancellation or validation error; no balance is inferred.
   */
  async request<T>(path: string, decode: (data: unknown) => T, body?: unknown, retry = true): Promise<T> {
    if (!/^\/api\/[a-z0-9/-]+$/.test(path)) throw new Error('Invalid API path');
    const payload = body === undefined ? undefined : JSON.stringify(body);
    if (body !== undefined && payload === undefined) throw new Error('Payload must serialize to JSON');
    for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
      this.lifetime.signal.throwIfAborted();
      let data: unknown;
      try {
        data = await this.exchange(path, payload);
      } catch (error) {
        if (this.lifetime.signal.aborted || !retry || !this.isTransient(error) || attempt === MAX_ATTEMPTS - 1) {
          throw error;
        }
        await this.waitBeforeRetry();
        continue;
      }
      return decode(data);
    }
    throw new Error('Response unavailable');
  }

  private async exchange(path: string, payload: string | undefined): Promise<unknown> {
    const controller = new AbortController();
    this.pending.add(controller);
    const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
    try {
      const response = await fetch(path, {
        method: payload === undefined ? 'GET' : 'POST',
        credentials: 'same-origin',
        signal: controller.signal,
        headers: payload === undefined ? {} : {
          'Content-Type': 'application/json',
          'X-Game-Client': 'neon-vault-v1',
        },
        ...(payload === undefined ? {} : { body: payload }),
      });
      if (!response.ok) throw await this.responseError(response);
      const data: unknown = await response.json();
      return data;
    } finally {
      clearTimeout(timer);
      this.pending.delete(controller);
    }
  }

  private async responseError(response: Response): Promise<ApiError> {
    let data: unknown;
    try {
      data = await response.json();
    } catch (error) {
      // Proxies can return HTML for a 502/503. Keep the HTTP status for retry policy.
      if (!(error instanceof SyntaxError)) throw error;
    }
    const parsed = errorSchema.safeParse(data);
    return new ApiError(
      parsed.success ? parsed.data.error.code : 'HTTP_ERROR',
      parsed.success ? parsed.data.error.message : 'Communication error',
      response.status,
    );
  }

  private isTransient(error: unknown): boolean {
    return error instanceof TypeError
      || (error instanceof DOMException && error.name === 'AbortError')
      || (error instanceof ApiError && error.status >= 500);
  }

  private waitBeforeRetry(): Promise<void> {
    this.lifetime.signal.throwIfAborted();
    return new Promise((resolve, reject) => {
      const cancel = (): void => {
        clearTimeout(timer);
        reject(this.lifetime.signal.reason);
      };
      const timer = setTimeout(() => {
        this.lifetime.signal.removeEventListener('abort', cancel);
        resolve();
      }, RETRY_DELAY_MS + Math.random() * RETRY_JITTER_MS);
      this.lifetime.signal.addEventListener('abort', cancel, { once: true });
    });
  }
}
