import { readFile } from 'node:fs/promises';
import assert from 'node:assert/strict';
import test from 'node:test';

test('all installation content is static HTML and has no production reference dependency', async () => {
  const html = await readFile(
    new URL('../dist/index.html', import.meta.url),
    'utf8',
  );
  for (const platform of [
    'easepi',
    'istoreos',
    'asusgo',
    'lede',
    'openwrt',
    'synology',
    'qnap',
    'docker',
    'fnos',
    'padavan',
    'readynas',
    'ikuai',
    'unraid',
    'terramaster',
    'windows',
    'linux',
    'zspace',
    'ugreen',
  ])
    assert.ok(html.includes(`data-guide="${platform}"`), platform);
  for (const text of [
    'EasePi 的 iStoreOS 固件默认已安装 DDNSTO',
    '在「全部软件」中搜索 DDNSTO 并安装',
    '生成域名',
    '开始配置',
    '脚本自动识别受支持的平台',
    '安装启动完成后，进入控制台确认设备在线',
    '查看 EasePi 完整教程',
    '复制安装命令',
    '扫码确认账号',
    'AI 帮我装',
  ])
    assert.ok(html.includes(text), text);
  assert.doesNotMatch(html, /192\.168\.9\.3:6002|src="[^\"]*reference\//);
  assert.doesNotMatch(html, /DEMO_TOKEN_NOT_VALID|模拟扫码成功/);
  assert.match(html, /<code><\/code>/);
  assert.ok(!html.includes('https://web.toany.net/i'));
  assert.ok(html.includes('https://run.ddnsto.com/install.md'));
  assert.ok(!html.includes('/ddnsto-install/agent/install.md'));
  if (process.env.SITE_ENV !== 'test')
    assert.doesNotMatch(html, /entry-r6|--env test/);
  if (process.env.SITE_ENV !== 'production') assert.match(html, /noindex/);
});

test('软件安装原图与各设备的站内教程共用同一文件', async () => {
  const { parse } = await import('node-html-parser');
  const { articleFile, contentRoot } =
    await import('../src/features/docs/urls.mjs');
  const root = new URL('../dist/', import.meta.url);
  const home = parse(await readFile(new URL('index.html', root), 'utf8'));
  const design = JSON.parse(
    await readFile(
      new URL('../src/content/installationDesign.json', import.meta.url),
      'utf8',
    ),
  );
  for (const platform of design) {
    // Desktop GUI guides replace the legacy CLI/Windows screenshots.
    if (['Windows', 'Linux'].includes(platform.label)) continue;
    const article = home
      .querySelectorAll('[data-guide]')
      .find((el) => el.querySelector('h3')?.text.trim() === platform.label);
    const photos = article?.querySelectorAll('[data-software-photo]') || [];
    if (!platform.steps.some((step) => step.kind === 'walkthrough')) continue;
    assert.ok(photos.length, platform.label);
    const chapter =
      'quickstart/install-guide/' +
      new URL(platform.url).pathname.split('/').pop();
    const body = parse(
      JSON.parse(
        await readFile(
          new URL(contentRoot.slice(1) + articleFile(chapter), root),
          'utf8',
        ),
      ),
    );
    const originals = new Set(
      body.querySelectorAll('img').map((img) => img.getAttribute('src')),
    );
    for (const photo of photos) {
      const full = photo.getAttribute('href');
      assert.ok(originals.has(full), platform.label);
      assert.equal(
        photo.querySelector('img')?.getAttribute('src'),
        full,
        platform.label,
      );
    }
  }
});

test('GUI installers remain available in static HTML without legacy package links', async () => {
  const { parse } = await import('node-html-parser');
  const home = parse(
    await readFile(new URL('../dist/index.html', import.meta.url), 'utf8'),
  );
  let count = 0;
  for (const platform of ['windows', 'macos', 'linux']) {
    const panel = home.querySelector(`[data-guide="${platform}"]`);
    assert.ok(panel);
    assert.match(panel.text, /DDNSTO 图形客户端/);
    assert.doesNotMatch(panel.text, /绿色程序|命令行程序|chmod/);
    const links = panel.querySelectorAll('[data-gui-download]');
    assert.equal(links.length, platform === 'linux' ? 4 : 2);
    for (const link of links) {
      assert.match(
        link.getAttribute('href'),
        new RegExp(
          `^https://run\\.ddnsto\\.com/download/gui/${platform}/(amd64|arm64)/(exe|dmg|deb|rpm)$`,
        ),
      );
      count++;
    }
  }
  assert.equal(count, 8);
});
