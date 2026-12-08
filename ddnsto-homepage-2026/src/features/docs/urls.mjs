// Query links also work for newly added chapters on a plain static file host.
export const sourceRoot = 'https://doc.istoreos.com/zh/guide/ddnsto/';
export const rawRoot =
  'https://raw.githubusercontent.com/linkease/doc.linkease.com/master/docs/';
export const guidePath = 'zh/guide/ddnsto/';

export function chapterHref(chapter) {
  return chapter
    ? '/docs/?page=' + encodeURIComponent(chapter).replaceAll('%2F', '/')
    : '/docs/';
}

export function validChapter(chapter) {
  return (
    chapter === '' ||
    /^(?:[\p{L}\p{N}_-]+\/)*(?:[\p{L}\p{N}_-]+(?:\/|\.html))$/u.test(chapter)
  );
}

export function markdownUrl(chapter) {
  return (
    rawRoot +
    guidePath +
    (!chapter || chapter.endsWith('/')
      ? chapter + 'README.md'
      : chapter.replace(/\.html$/, '.md'))
  );
}

export function docsHref(href) {
  if (!/^https?:\/\//i.test(href)) return href;
  const url = new URL(href);
  if (
    !['doc.istoreos.com', 'doc.linkease.com'].includes(url.hostname) ||
    !url.pathname.startsWith('/' + guidePath)
  )
    return href;
  const path = decodeURIComponent(url.pathname.slice(guidePath.length + 1))
    .replace(/(^|\/)(?:index\.html|README\.md)$/i, '$1')
    .replace(/\.md$/i, '.html');
  return validChapter(path) ? chapterHref(path) + url.hash : href;
}

export const mirrorRoot =
  'https://cdn.jsdelivr.net/gh/linkease/doc.linkease.com@master/docs/';
export const catalogUrl = rawRoot + '.vuepress/config.js';

export function imageUrl(src, chapter) {
  return src.startsWith('/') && !src.startsWith('//')
    ? new URL(src.slice(1), rawRoot + '.vuepress/public/').href
    : new URL(src, markdownUrl(chapter)).href;
}
