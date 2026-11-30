/** The existing business API owns scan grants; browser login cookies are not used. */
export interface DeviceProfile {
  id: number;
  token?: string;
}
export interface InstallAuthApi {
  image: string;
  close(): void;
  poll(signal: AbortSignal): Promise<{ status: 'pending' | 'ready' }>;
  redeem(signal: AbortSignal): Promise<DeviceProfile[]>;
}
export type InstallAuthFactory = (
  signal: AbortSignal,
) => Promise<InstallAuthApi>;

export function createInstallAuthApi(): InstallAuthFactory {
  return async (signal) => {
    // getRandomValues also works on the LAN HTTP development entry.
    const proof = Array.from(crypto.getRandomValues(new Uint8Array(32)))
      .map((value) => value.toString(16).padStart(2, '0'))
      .join('');
    let id: string | undefined;
    const request = async <T>(action: string, currentSignal?: AbortSignal) => {
      const response = await fetch('/api/auth/install-scan/' + action + '/', {
        method: 'POST',
        credentials: 'omit',
        cache: 'no-store',
        headers: {
          'Content-Type': 'application/json',
          'X-Install-Request': '1',
        },
        body: JSON.stringify({ proof, ...(id ? { id } : {}) }),
        signal: currentSignal
          ? AbortSignal.any([currentSignal, AbortSignal.timeout(25_000)])
          : AbortSignal.timeout(5_000),
        keepalive: action === 'cancel',
      });
      if (!response.ok) {
        if (response.status === 410)
          throw new DOMException('二维码已过期，请重新扫码', 'TimeoutError');
        throw new Error('扫码服务请求失败，请重试');
      }
      return (await response.json()) as T;
    };
    const created = await request<{ id: string; image: string }>(
      'start',
      signal,
    );
    id = created.id;
    let closed = false;
    const close = () => {
      if (closed || !id) return;
      closed = true;
      void request('cancel').catch(() => {});
    };
    if (!/^[a-f0-9]{32}$/.test(id) || !created.image) {
      close();
      throw new Error('二维码数据不完整，请重试');
    }
    return {
      image: created.image,
      close,
      poll: (signal) => request('status', signal),
      redeem: (signal) => request('redeem', signal),
    };
  };
}
