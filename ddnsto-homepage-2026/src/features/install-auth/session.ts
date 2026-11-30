import type { InstallAuthApi, InstallAuthFactory } from './api';

export type AuthState =
  | { phase: 'loading' | 'syncing' | 'cancelled' | 'expired' }
  | { phase: 'scanning'; qrValue: string }
  | { phase: 'authenticated' }
  | { phase: 'error'; message: string };

function delay(ms: number, signal: AbortSignal) {
  return new Promise<void>((resolve, reject) => {
    signal.throwIfAborted();
    const abort = () => {
      clearTimeout(timer);
      reject(new DOMException('Cancelled', 'AbortError'));
    };
    const timer = setTimeout(() => {
      signal.removeEventListener('abort', abort);
      resolve();
    }, ms);
    signal.addEventListener('abort', abort, { once: true });
  });
}

/** One fresh authorization; it never establishes or replaces a browser login. */
export class InstallAuthSession {
  private controller?: AbortController;
  private token: string | null = null;
  constructor(
    private open: InstallAuthFactory,
    private onState: (state: AuthState) => void,
  ) {}
  getDeviceToken() {
    return this.token;
  }
  cancel() {
    this.controller?.abort();
    this.controller = undefined;
    this.token = null;
    this.onState({ phase: 'cancelled' });
  }
  async start() {
    this.controller?.abort();
    this.token = null;
    const controller = new AbortController();
    this.controller = controller;
    const signal = controller.signal;
    const deadline = setTimeout(
      () => controller.abort(new DOMException('Expired', 'TimeoutError')),
      190_000,
    );
    const emit = (state: AuthState) => {
      signal.throwIfAborted();
      if (this.controller !== controller)
        throw new DOMException('Stale', 'AbortError');
      this.onState(state);
    };
    let api: InstallAuthApi | undefined;
    try {
      emit({ phase: 'loading' });
      api = await this.open(signal);
      emit({ phase: 'scanning', qrValue: api.image });
      while (true) {
        const result = await api.poll(signal);
        signal.throwIfAborted();
        if (result.status === 'ready') break;
        if (result.status !== 'pending')
          throw new Error('扫码状态异常，请重试');
        await delay(1000, signal);
      }
      emit({ phase: 'syncing' });
      // The backend permits same-proof retries for 30s after the first redemption.
      for (let attempt = 0; attempt < 3; attempt++) {
        let profiles;
        try {
          profiles = await api.redeem(signal);
        } catch (error) {
          signal.throwIfAborted();
          if (error instanceof DOMException && error.name === 'TimeoutError')
            throw error;
          if (attempt === 2) throw error;
          await delay(500, signal);
          continue;
        }
        signal.throwIfAborted();
        const profile = Array.isArray(profiles) ? profiles[0] : undefined;
        if (
          !profile?.id ||
          typeof profile.token !== 'string' ||
          !profile.token.trim()
        )
          throw new Error('扫码已完成，但未取得设备令牌，请重试');
        this.token = profile.token.trim();
        emit({ phase: 'authenticated' });
        return;
      }
    } catch (error) {
      if (this.controller !== controller) return;
      this.token = null;
      if (
        signal.reason?.name === 'TimeoutError' ||
        (error instanceof DOMException && error.name === 'TimeoutError')
      ) {
        this.onState({ phase: 'expired' });
      } else if (!signal.aborted) {
        this.onState({
          phase: 'error',
          message: error instanceof Error ? error.message : '认证失败，请重试',
        });
      }
    } finally {
      clearTimeout(deadline);
      api?.close();
    }
  }
}
