import { rawRoot, mirrorRoot } from './urls.mjs';

export type Source = 'github' | 'cdn';

export function sourceUrl(url: string, source: Source) {
  if (source === 'cdn') return mirrorRoot + url.slice(rawRoot.length);
  return url;
}

export class MissingSource extends Error {
  constructor(readonly url: string) {
    super('文档源不存在');
  }
}

export async function readSource(url: string) {
  const controller = new AbortController();
  async function fetchFrom(source: Source) {
    const response = await fetch(sourceUrl(url, source), {
      credentials: 'omit',
      signal: controller.signal,
      cache: 'no-cache',
    });
    if (response.status === 404) throw new MissingSource(url);
    if (
      !response.ok ||
      response.headers.get('content-type')?.includes('text/html')
    )
      throw new Error('文档源响应异常');
    return { text: await response.text(), source };
  }

  let startMirror!: () => void;
  const mirrorReady = new Promise<void>((resolve) => {
    startMirror = resolve;
  });
  const mirrorTimer = setTimeout(startMirror, 1200);
  const deadline = setTimeout(() => controller.abort(), 9200);
  try {
    const primary = fetchFrom('github');
    void primary.catch(startMirror);
    return await Promise.any([
      primary,
      mirrorReady.then(() => fetchFrom('cdn')),
    ]);
  } catch (error) {
    if (
      error instanceof AggregateError &&
      error.errors.every((cause) => cause instanceof MissingSource)
    )
      throw new MissingSource(url);
    throw new Error('无法读取文档');
  } finally {
    clearTimeout(mirrorTimer);
    clearTimeout(deadline);
    controller.abort();
  }
}
