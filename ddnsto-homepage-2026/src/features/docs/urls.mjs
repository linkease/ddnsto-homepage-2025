// Query links also work for newly added chapters on a plain static file host.
export const sourceRoot = 'https://doc.istoreos.com/zh/guide/ddnsto/';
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

export const contentRoot = '/docs/content/';
export const catalogUrl = contentRoot + 'catalog.json';

export function articleFile(chapter) {
  const path =
    !chapter || chapter.endsWith('/')
      ? chapter + 'index'
      : chapter.slice(0, -5);
  return 'chapters/' + path + '.json';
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
