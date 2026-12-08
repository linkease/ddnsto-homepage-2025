import assert from 'node:assert/strict';
import { readFileSync, statSync } from 'node:fs';
import test from 'node:test';
import { parse } from 'node-html-parser';
import { articleFile, contentRoot } from '../src/features/docs/urls.mjs';

test('发布包的目录、搜索标题、正文和配图均可直接从静态文件读取', () => {
  const root = new URL('../dist/docs/content/', import.meta.url);
  const groups = JSON.parse(
    readFileSync(new URL('catalog.json', root), 'utf8'),
  );
  const entries = groups.flatMap((group) => group.entries);
  assert.ok(entries.some((entry) => entry.path === ''));
  assert.ok(
    entries.some(
      (entry) => entry.path === 'quickstart/install-guide/windows.html',
    ),
  );
  assert.equal(
    new Set(entries.map((entry) => entry.path)).size,
    entries.length,
  );
  for (const entry of entries) {
    assert.ok(entry.label);
    const html = JSON.parse(
      readFileSync(new URL(articleFile(entry.path), root), 'utf8'),
    );
    const body = parse(html);
    assert.ok(body.text.trim(), entry.path);
    assert.deepEqual(
      entry.headings,
      body.querySelectorAll('h1,h2,h3').map((el) => el.text.trim()),
    );
    for (const image of body.querySelectorAll('img')) {
      const src = image.getAttribute('src');
      if (src?.startsWith('data:image/')) continue;
      assert.ok(src?.startsWith(contentRoot + 'images/'), entry.path);
      assert.ok(
        statSync(new URL(src.slice(contentRoot.length), root)).size > 0,
        src,
      );
    }
  }
});
