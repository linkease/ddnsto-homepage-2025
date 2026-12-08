import type { Entry } from './catalog';
import { chapterHref } from './urls.mjs';

export function enableSearch(entries: Entry[]) {
  const search = document.querySelector<HTMLElement>('.doc-search')!;
  const input = search.querySelector('input')!;
  const results = document.querySelector<HTMLElement>('#doc-results')!;
  const status = document.createElement('p');
  const pages = entries.map((entry) => {
    const link = document.createElement('a');
    link.href = chapterHref(entry.path);
    link.textContent = entry.label;
    results.append(link);
    return {
      link,
      terms: [entry.label, ...entry.headings].join(' ').toLowerCase(),
    };
  });
  results.append(status);
  search.hidden = false;
  status.textContent = '没有找到匹配的文档';
  function open() {
    const q = input.value.trim().toLowerCase();
    results.hidden = !q;
    for (const page of pages) page.link.hidden = !page.terms.includes(q);
    status.hidden = pages.some((page) => !page.link.hidden);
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
