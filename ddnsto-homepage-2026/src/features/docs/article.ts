import DOMPurify from 'dompurify';
import { sourceRoot, docsHref } from './urls.mjs';

// Reserve space for previously seen images when restoring a history entry.
const imageSizes = new Map<string, { width: number; height: number }>();

export function readArticle(html: string, chapter: string) {
  const body = DOMPurify.sanitize(html, {
    RETURN_DOM_FRAGMENT: true,
    ALLOWED_TAGS:
      'p div span br hr a img h1 h2 h3 h4 h5 h6 ol ul li strong em b i del blockquote pre code kbd table thead tbody tr th td sup sub details summary'.split(
        ' ',
      ),
    ALLOWED_ATTR: ['href', 'src', 'alt', 'title', 'colspan', 'rowspan', 'id'],
    ALLOW_DATA_ATTR: false,
  });
  if (!body) throw new Error('无法解析文档正文');
  const published = new URL(chapter, sourceRoot);
  for (const link of body.querySelectorAll<HTMLAnchorElement>('a[href]')) {
    const href = link.getAttribute('href')!;
    if (href.startsWith('#')) continue;
    const dest = new URL(href, published);
    link.href = docsHref(dest.href);
    if (
      (link.protocol === 'https:' || link.protocol === 'http:') &&
      link.origin !== location.origin
    ) {
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
    }
  }
  for (const image of body.querySelectorAll<HTMLImageElement>('img[src]')) {
    const url = image.src;
    const known = imageSizes.get(url);
    if (known) {
      image.width = known.width;
      image.height = known.height;
    }
    image.addEventListener(
      'load',
      () => {
        if (image.naturalWidth && image.naturalHeight) {
          image.width = image.naturalWidth;
          image.height = image.naturalHeight;
          imageSizes.set(url, {
            width: image.naturalWidth,
            height: image.naturalHeight,
          });
        }
      },
      { once: true },
    );
    image.loading = 'lazy';
  }
  const first = body.querySelector('h1');
  first?.remove();
  return {
    body,
    first,
    headings: [...body.querySelectorAll<HTMLElement>('h2,h3')],
  };
}
