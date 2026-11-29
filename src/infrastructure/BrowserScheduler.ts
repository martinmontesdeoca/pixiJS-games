import type { Scheduler, DelayTask } from '../application/AutoPlay';

export class BrowserScheduler implements Scheduler {
  delay(durationMs: number): DelayTask {
    let finish: (() => void) | undefined;
    const promise = new Promise<void>((resolve) => { finish = resolve; });
    const timer = setTimeout(() => finish?.(), durationMs);
    return { promise, cancel: () => { clearTimeout(timer); finish?.(); } };
  }
}
