import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { publishedPaths } from '../src/config/publishing.mjs';
import { parse } from 'node-html-parser';

test('首页静态 HTML 说明产品用途，并能沿正文链接发现设备与场景指南', () => {
  const page = (path) =>
    parse(
      readFileSync(
        new URL(`../dist${path}index.html`, import.meta.url),
        'utf8',
      ),
    );
  const home = page('/');
  assert.match(home.querySelector('title').text, /DDNSTO.*内网穿透/);
  assert.match(
    home.querySelector('meta[name="description"]').getAttribute('content'),
    /NAS.*路由器/,
  );
  assert.match(home.querySelector('.hero-value').text, /内网穿透/);

  const guides = publishedPaths.filter((path) =>
    /^\/(devices|scenarios)\//.test(path),
  );
  const reachable = new Set(['/']);
  for (const path of reachable) {
    for (const link of page(path).querySelectorAll('a[href]')) {
      const href = link.getAttribute('href');
      if (guides.includes(href)) reachable.add(href);
    }
  }
  assert.deepEqual(
    guides.filter((path) => !reachable.has(path)),
    [],
  );
});

test('all published routes contain distinct static content and complete preview metadata', () => {
  const titles = new Set(),
    descriptions = new Set();
  for (const path of publishedPaths) {
    const html = readFileSync(
      new URL(`../dist${path}index.html`, import.meta.url),
      'utf8',
    );
    assert.equal((html.match(/<h1\b/g) || []).length, 1, path);
    const title = html.match(/<title>(.*?)<\/title>/s)?.[1];
    const description = html.match(/name="description" content="([^"]+)"/)?.[1];
    assert.ok(title && description, path);
    assert.ok(!titles.has(title), path);
    titles.add(title);
    assert.ok(!descriptions.has(description), path);
    descriptions.add(description);
    assert.match(html, /property="og:image"/);
    assert.match(html, /name="twitter:card" content="summary_large_image"/);
    assert.match(html, /noindex,nofollow/);
    assert.doesNotMatch(
      html,
      /阶段待实现|将在 M6 接入|preview\.invalid|rel="canonical"/,
    );
    if (path.startsWith('/devices/')) assert.match(html, /安装与配置步骤/);
    if (path.startsWith('/scenarios/')) assert.match(html, /能力与使用边界/);
  }
  assert.equal(publishedPaths.length, 24);
  assert.ok(
    existsSync(new URL('../dist/images/brand/share.png', import.meta.url)),
  );
});
