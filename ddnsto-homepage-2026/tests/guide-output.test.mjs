import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
test('guide remains directly accessible without homepage or docs entry points', () => {
  const html = readFileSync(
    new URL('../dist/guide/index.html', import.meta.url),
    'utf8',
  );
  for (const id of [
    'intro',
    'address',
    'first',
    'practice',
    'diagnose',
    'access',
  ])
    assert.ok(html.includes(`id="${id}"`), id);
  assert.match(html, /访问路径/);
  assert.match(html, /192\.168\.1\.10:8080/);
  assert.match(html, /\/web\//);
  assert.ok(
    existsSync(new URL('../dist/images/guide/website.png', import.meta.url)),
  );
  for (const path of ['index.html', 'docs/index.html'])
    assert.doesNotMatch(
      readFileSync(new URL('../dist/' + path, import.meta.url), 'utf8'),
      /href="\/guide\/"/,
    );
});
