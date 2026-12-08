// Build-only. VuePress exposes the next article and its active sidebar group on each published page.
import { createHash } from 'node:crypto';
import { parse } from 'node-html-parser';
import type { Group } from './catalog';
import { articleFile, contentRoot, sourceRoot, validChapter } from './urls.mjs';

interface SnapshotFile {
  file: string;
  body: string | Uint8Array<ArrayBuffer>;
  type: string;
}

async function download(url: URL, type: string) {
  for (let attempt = 1; ; attempt++) {
    try {
      const response = await fetch(url, { signal: AbortSignal.timeout(20000) });
      const mime = response.headers.get('content-type')?.split(';')[0] || '';
      if (!response.ok || !mime.startsWith(type))
        throw new Error(`HTTP ${response.status} (${mime})`);
      return { mime, bytes: new Uint8Array(await response.arrayBuffer()) };
    } catch (cause) {
      if (attempt === 3) throw new Error(`文档同步失败 ${url}`, { cause });
    }
  }
}

function chapterPath(href: string, base: URL) {
  const url = new URL(href, base);
  if (!url.href.startsWith(sourceRoot))
    throw new Error(`文档链接超出目录 ${url}`);
  const path = decodeURIComponent(
    url.pathname.slice(new URL(sourceRoot).pathname.length),
  );
  if (!validChapter(path)) throw new Error(`无效文档路径 ${path}`);
  return path;
}

export async function buildSnapshot() {
  const files = new Map<string, SnapshotFile>();
  const groups = new Map<string, Group>();
  const chapters = new Set<string>();
  const expected = new Set<string>();
  const expectedGroups = new Set<string>();
  const images = new Map<string, Promise<string>>();
  const imageExtensions: Record<string, string> = {
    'image/png': 'png',
    'image/jpeg': 'jpg',
    'image/gif': 'gif',
    'image/webp': 'webp',
    'image/avif': 'avif',
    'image/svg+xml': 'svg',
  };
  async function copyImage(url: URL) {
    const { bytes, mime } = await download(url, 'image/');
    const ext = imageExtensions[mime];
    if (!ext) throw new Error(`不支持的文档配图 ${url}: ${mime}`);
    const hash = createHash('sha256').update(bytes).digest('hex');
    const file = `images/${hash}.${ext}`;
    files.set(file, { file, body: bytes, type: mime });
    return contentRoot + file;
  }
  function json(file: string, data: unknown) {
    files.set(file, {
      file,
      body: JSON.stringify(data),
      type: 'application/json',
    });
  }

  let path: string | undefined = '';
  while (path !== undefined) {
    if (chapters.has(path)) throw new Error(`原站下一篇链接形成循环 ${path}`);
    chapters.add(path);
    const url: URL = new URL(path, sourceRoot);
    const { bytes } = await download(url, 'text/html');
    const page = parse(new TextDecoder().decode(bytes));
    const body = page.querySelector('main .theme-default-content');
    const active = page.querySelector('aside.sidebar a.sidebar-link.active');
    const group = active
      ?.closest('section')
      ?.querySelector('.sidebar-heading span')
      ?.text.trim();
    if (
      !body ||
      !body.text.trim() ||
      !active ||
      !group ||
      chapterPath(active.getAttribute('href')!, url) !== path
    )
      throw new Error(`原站文章或目录结构异常 ${url}`);
    for (const link of page.querySelectorAll(
      'aside.sidebar a.sidebar-link[href]',
    ))
      expected.add(chapterPath(link.getAttribute('href')!, url));
    for (const section of page.querySelectorAll(
      'aside.sidebar .depth-1 > .sidebar-heading > span:first-child',
    ))
      expectedGroups.add(section.text.trim());

    for (const extra of body.querySelectorAll(
      '.header-anchor, .icon.outbound, .sr-only, script, style',
    ))
      extra.remove();
    await Promise.all(
      body.querySelectorAll('img').map(async (image) => {
        const src = image.getAttribute('src');
        if (!src) throw new Error(`配图缺少地址 ${url}`);
        if (src.startsWith('data:image/')) return;
        const remote = new URL(src, url);
        if (remote.origin !== url.origin)
          throw new Error(`请核实新增的配图来源 ${remote.origin} (${url})`);
        if (!images.has(remote.href))
          images.set(remote.href, copyImage(remote));
        image.setAttribute('src', (await images.get(remote.href))!);
      }),
    );
    const name = path ? group : '文档总览';
    if (!groups.has(name)) groups.set(name, { name, entries: [] });
    groups.get(name)!.entries.push({
      path,
      label: active.text.trim(),
      headings: body.querySelectorAll('h1,h2,h3').map((el) => el.text.trim()),
    });
    json(articleFile(path), body.innerHTML);
    const next = page.querySelector('.page-nav .next a')?.getAttribute('href');
    path = next ? chapterPath(next, url) : undefined;
  }
  for (const path of expected)
    if (!chapters.has(path)) throw new Error(`静态文档缺少目录章节 ${path}`);
  for (const group of expectedGroups)
    if (!groups.has(group)) throw new Error(`静态文档缺少目录分组 ${group}`);
  json('catalog.json', [...groups.values()]);
  console.log(
    `DDNSTO 文档已同步：${chapters.size} 篇，${images.size} 个配图地址`,
  );
  return files;
}
