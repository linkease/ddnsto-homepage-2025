import type { Group } from './catalog';
import { readArticle } from './article';
import {
  chapterHref,
  validChapter,
  articleFile,
  contentRoot,
  catalogUrl,
} from './urls.mjs';
import { enableSearch } from './search';

const nav = document.querySelector<HTMLElement>('#doc-categories')!;
const title = document.querySelector<HTMLHeadingElement>('.doc-article h1')!;
const body = document.querySelector<HTMLElement>('.doc-body')!;
const toc = document.querySelector<HTMLElement>('.doc-toc')!;
const retryButton = document.querySelector<HTMLButtonElement>('.doc-retry')!;
const status = document.querySelector<HTMLElement>('.doc-status')!;
const toggle = document.querySelector<HTMLButtonElement>(
  '.docs-mobile-toggle',
)!;
let displayedChapter: string | null = null;
let navigation = 0;
let failedUrl: URL | null = null;
let catalog: Promise<Group[]> | undefined;

function getCatalog() {
  catalog ??= fetch(catalogUrl)
    .then(async (response) => {
      if (!response.ok) throw new Error('无法读取文档目录');
      return (await response.json()) as Group[];
    })
    .catch((error) => {
      catalog = undefined;
      throw error;
    });
  return catalog;
}
const reader = document.querySelector<HTMLElement>('.docs-reader')!;
const tools = reader.querySelector<HTMLElement>('.docs-tools')!;
function syncToolsHeight() {
  reader.style.setProperty(
    '--docs-tools-height',
    tools.getBoundingClientRect().height + 'px',
  );
}
new ResizeObserver(syncToolsHeight).observe(tools);

function addLink(parent: HTMLElement, href: string, label: string) {
  const link = document.createElement('a');
  link.href = href;
  link.textContent = label;
  parent.append(link);
  return link;
}
function showCatalog(groups: Group[]) {
  for (const group of groups) {
    const details = document.createElement('details');
    const summary = document.createElement('summary');
    summary.textContent = group.name;
    details.append(summary);
    for (const entry of group.entries) {
      addLink(details, chapterHref(entry.path), entry.label);
    }
    nav.append(details);
  }
}
function selectChapter(chapter: string) {
  nav.querySelector('[aria-current]')?.removeAttribute('aria-current');
  const current = [...nav.querySelectorAll('a')].find(
    (link) => link.getAttribute('href') === chapterHref(chapter),
  );
  current?.setAttribute('aria-current', 'page');
  const group = current?.closest('details');
  if (group) group.open = true;
  const name = group?.querySelector('summary')?.textContent;
  document.querySelector('.doc-crumb span')!.textContent = name
    ? ' / ' + name
    : '';
}

// Multiple visits to the same URL can have different reading positions.
const positions = new Map<string, number>();
function entryKey(): string {
  if (history.state?.docEntry) return history.state.docEntry;
  const key = Math.random().toString(36).slice(2);
  history.replaceState({ ...history.state, docEntry: key }, '');
  return key;
}
history.scrollRestoration = 'manual';
let activeEntry = entryKey();
let renderedEntry: string | null = null;
function rememberPosition() {
  if (renderedEntry === activeEntry) positions.set(activeEntry, window.scrollY);
}

function positionArticle(url: URL) {
  let id = url.hash.slice(1);
  try {
    id = decodeURIComponent(id);
  } catch {
    /* A literal fragment can still match. */
  }
  const anchor = id && document.getElementById(id);
  if (anchor) anchor.scrollIntoView();
  else window.scrollTo({ top: 0, behavior: 'instant' });
}

type NavigationMode = 'initial' | 'push' | 'history';
async function load(url: URL, mode: NavigationMode, retry = false) {
  const request = ++navigation;
  retryButton.hidden = true;
  failedUrl = null;
  const chapter = url.searchParams.get('page') || '';
  const switching = displayedChapter !== null;
  const results = document.querySelector<HTMLElement>('#doc-results')!;
  results.hidden = true;

  function commitEntry() {
    if (mode === 'push' && location.href !== url.href) {
      rememberPosition();
      history.pushState(null, '', url);
      activeEntry = entryKey();
    }
  }
  function finish() {
    renderedEntry = activeEntry;
    displayedChapter = chapter;
    selectChapter(chapter);
    status.textContent = '';
    toggle.setAttribute('aria-expanded', 'false');
    const saved = mode === 'history' ? positions.get(activeEntry) : undefined;
    if (saved !== undefined)
      window.scrollTo({ top: saved, behavior: 'instant' });
    else if (switching || url.hash || mode === 'history') positionArticle(url);
    if (mode === 'push' && !url.hash) title.focus({ preventScroll: true });
  }

  if (chapter === displayedChapter && !retry) {
    commitEntry();
    finish();
    return;
  }
  if (switching) status.textContent = '正在切换…';
  function showArticle() {
    title.removeAttribute('id');
    toc.querySelectorAll('a').forEach((link) => link.remove());
    toc.hidden = true;
  }
  function showMissing() {
    commitEntry();
    showArticle();
    title.textContent = '找不到这篇文档';
    document.title = '找不到这篇文档 · DDNSTO 文档中心';
    body.replaceChildren();
    addLink(body, '/docs/', '返回文档总览');
    finish();
  }
  if (!validChapter(chapter)) return showMissing();
  try {
    const groups = await getCatalog();
    if (request !== navigation) return;
    const entries = groups.flatMap((g) => g.entries);
    if (!nav.querySelector('details')) {
      showCatalog(groups);
      toggle.hidden = false;
      enableSearch(entries);
    }
    const entry = entries.find((item) => item.path === chapter);
    if (!entry) return showMissing();
    const response = await fetch(contentRoot + articleFile(chapter));
    if (!response.ok) throw new Error('无法读取文章');
    const html: string = await response.json();
    if (request !== navigation) return;
    const { body: content, first, headings } = readArticle(html, chapter);
    commitEntry();
    showArticle();
    title.textContent = first?.textContent?.trim() || entry.label;
    if (first?.id) title.id = first.id;
    document.title = title.textContent + ' · DDNSTO 文档中心';
    body.replaceChildren(content);
    for (const heading of headings) {
      const link = addLink(toc, '#' + heading.id, heading.textContent || '');
      if (heading.tagName === 'H3') link.className = 'sub';
    }
    toc.hidden = !headings.length;
    finish();
  } catch {
    if (request !== navigation) return;
    failedUrl = url;
    if (mode !== 'push') {
      // The browser already changed the URL. Clear content belonging to the previous entry.
      displayedChapter = null;
      renderedEntry = null;
      showArticle();
      selectChapter(chapter);
      title.textContent =
        nav.querySelector('[aria-current]')?.textContent || 'DDNSTO 使用文档';
      document.title = title.textContent + ' · DDNSTO 文档中心';
      body.replaceChildren();
    }
    status.textContent = '文档暂时无法加载';
    retryButton.hidden = false;
  }
}

toggle.addEventListener('click', () =>
  toggle.setAttribute(
    'aria-expanded',
    String(toggle.getAttribute('aria-expanded') !== 'true'),
  ),
);
for (const event of ['focusin', 'click']) {
  document.addEventListener(event, (e) => {
    if (
      toggle.getAttribute('aria-expanded') === 'true' &&
      !toggle.contains(e.target as Node) &&
      !nav.contains(e.target as Node)
    )
      toggle.setAttribute('aria-expanded', 'false');
  });
}
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && toggle.getAttribute('aria-expanded') === 'true') {
    toggle.setAttribute('aria-expanded', 'false');
    toggle.focus();
  }
});
retryButton.addEventListener('click', () => {
  if (failedUrl)
    void load(
      failedUrl,
      failedUrl.href === location.href ? 'history' : 'push',
      true,
    );
});
document.addEventListener('click', (event) => {
  if (
    event.defaultPrevented ||
    event.button ||
    event.metaKey ||
    event.ctrlKey ||
    event.shiftKey ||
    event.altKey
  )
    return;
  const link =
    event.target instanceof Element
      ? event.target.closest<HTMLAnchorElement>('a[href]')
      : null;
  if (
    !link ||
    link.hasAttribute('download') ||
    (link.target && link.target !== '_self')
  )
    return;
  const url = new URL(link.href);
  if (url.origin !== location.origin || url.pathname !== '/docs/') return;
  if (link.getAttribute('href')?.startsWith('#') && !reader.contains(link))
    return;
  event.preventDefault();
  void load(url, 'push');
});
window.addEventListener('popstate', () => {
  rememberPosition();
  activeEntry = entryKey();
  void load(new URL(location.href), 'history');
});
void load(new URL(location.href), 'initial');
