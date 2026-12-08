import type { Entry } from './catalog';
import { readSource } from './source';
import { chapterHref, markdownUrl } from './urls.mjs';

export function enableSearch(
  entries: Entry[],
  chapter: string,
  currentMarkdown: string,
) {
  const search = document.querySelector<HTMLElement>('.doc-search')!;
  const input = search.querySelector('input')!;
  const results = document.querySelector<HTMLElement>('#doc-results')!;
  const status = document.createElement('p');
  const pages = entries.map((entry) => {
    const link = document.createElement('a');
    link.href = chapterHref(entry.path);
    link.textContent = entry.label;
    results.append(link);
    return { entry, link, terms: entry.label.toLowerCase() };
  });
  results.append(status);
  search.hidden = false;
  const pending = [...pages];
  let indexing = false;
  let searchVersion = 0;
  function filter() {
    const q = input.value.trim().toLowerCase();
    for (const page of pages) page.link.hidden = !page.terms.includes(q);
    status.textContent = indexing
      ? '正在搜索章节…'
      : pending.length
        ? '部分章节暂未搜索，重新输入可重试'
        : '没有找到匹配的文档';
    status.hidden = pages.some((page) => !page.link.hidden);
  }
  // Match titles immediately; load article headings only when someone searches.
  async function index() {
    if (indexing || !pending.length) return;
    indexing = true;
    const version = searchVersion;
    const failed: typeof pages = [];
    async function worker() {
      while (input.value.trim() && !results.hidden && pending.length) {
        const page = pending.shift()!;
        try {
          const markdown =
            page.entry.path === chapter
              ? currentMarkdown
              : (await readSource(markdownUrl(page.entry.path))).text;
          const headings = markdown.match(/^#{1,3}\s+.+/gm) || [];
          page.terms += ' ' + headings.join(' ').toLowerCase();
          filter();
        } catch {
          failed.push(page);
        }
      }
    }
    await Promise.all([worker(), worker(), worker()]);
    pending.push(...failed);
    indexing = false;
    filter();
    if (version !== searchVersion && !results.hidden) void index();
  }
  function open() {
    searchVersion++;
    results.hidden = !input.value.trim();
    if (!results.hidden) void index();
    filter();
  }
  input.addEventListener('input', open);
  input.addEventListener('focus', open);
  for (const event of ['focusin', 'click'])
    document.addEventListener(event, (e) => {
      if (!search.contains(e.target as Node)) results.hidden = true;
    });
  document.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
      e.preventDefault();
      input.focus();
      input.select();
    }
    if (e.key === 'Escape' && !results.hidden) {
      input.focus();
      results.hidden = true;
    }
    if (
      (e.key === 'ArrowDown' || e.key === 'Enter') &&
      e.target === input &&
      !results.hidden
    ) {
      const first = pages.find((page) => !page.link.hidden)?.link;
      if (first) {
        e.preventDefault();
        if (e.key === 'Enter') first.click();
        else first.focus();
      }
    }
  });
}
