export const SessionRenewal_SETTLE_MS = 3000;

interface IPendingRenewal {
  promise: Promise<void>;
  controller: AbortController;
}

// A renewal response that lands after a sign-out or a login would put the previous account's cookie back,
// so a renewal and a change of account never overlap.
export class SessionRenewal {
  private pending?: IPendingRenewal;
  private authChanges = 0;

  constructor(private readonly settleMs: number = SessionRenewal_SETTLE_MS) {}

  public async renew(request: (signal: AbortSignal) => Promise<void>): Promise<void> {
    if (this.authChanges > 0 || this.pending != null) {
      return;
    }
    const controller = new AbortController();
    // A failed renewal is dropped, because the next cold start sends another one.
    const pending = { controller, promise: request(controller.signal).catch(() => undefined) };
    this.pending = pending;
    await pending.promise;
    if (this.pending === pending) {
      this.pending = undefined;
    }
  }

  public async changeAuth<T>(change: () => Promise<T>): Promise<T> {
    this.authChanges += 1;
    try {
      await this.settle();
      return await change();
    } finally {
      this.authChanges -= 1;
    }
  }

  private async settle(): Promise<void> {
    const pending = this.pending;
    if (pending == null) {
      return;
    }
    let timer: ReturnType<typeof setTimeout> | undefined;
    const timeout = new Promise<void>((resolve) => {
      timer = setTimeout(() => {
        pending.controller.abort();
        this.pending = undefined;
        resolve();
      }, this.settleMs);
    });
    await Promise.race([pending.promise, timeout]);
    clearTimeout(timer);
  }
}
