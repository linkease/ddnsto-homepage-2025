import { test, expect } from '@playwright/test';

test('首页文档、章节搜索和锚点均留在官网，深链接可刷新', async ({
  page,
  isMobile,
}) => {
  // Keep the interaction test independent of external network timing.
  const source =
    'https://raw.githubusercontent.com/linkease/doc.linkease.com/master/docs/';
  const files: Record<string, string> = {
    '.vuepress/config.js': `module.exports={sidebar:{'/zh/guide/ddnsto/':[{children:[['','总览'],
      {title:'🟢 3分钟上手',children:[['quickstart/install-guide/windows','Windows']]},
      {title:'场景指南',children:[['scenarios/remote-ssh','SSH 远程管理']]}]}]}};`,
    'zh/guide/ddnsto/README.md': '# DDNSTO',
    'zh/guide/ddnsto/quickstart/install-guide/windows.md': '# Windows 安装指南',
    'zh/guide/ddnsto/scenarios/remote-ssh.md': '# SSH 远程管理\n\n## 配置连接',
  };
  await page.route(source + '**', (route) => {
    const file = files[route.request().url().slice(source.length)];
    return route.fulfill({
      status: file === undefined ? 404 : 200,
      contentType: 'text/plain; charset=utf-8',
      body: file || '',
    });
  });
  await page.goto('/');
  if (isMobile) {
    await page.getByRole('button', { name: '切换导航菜单' }).click();
    await page.getByRole('link', { name: '官方文档', exact: true }).click();
  } else {
    await page
      .getByRole('navigation', { name: '主要导航' })
      .getByRole('link', { name: '文档', exact: true })
      .click();
  }
  await expect(page).toHaveURL(/\/docs\/$/);
  await expect(page.locator('main h1')).toHaveText('DDNSTO');
  if (isMobile)
    await page.getByRole('button', { name: '浏览文档目录' }).click();
  const nav = page.getByRole('navigation', { name: '文档分类' });
  await nav.getByText('🟢 3分钟上手', { exact: true }).click();
  await nav.getByRole('link', { name: 'Windows', exact: true }).click();
  await expect(page.locator('main h1')).toContainText('Windows');
  const search = page.getByRole('searchbox');
  await search.fill('SSH');
  await page
    .locator('#doc-results a:visible')
    .filter({ hasText: 'SSH' })
    .first()
    .click();
  await expect(page).toHaveURL(/\/docs\/\?page=scenarios\/remote-ssh\.html$/);
  if (!isMobile) {
    await page
      .getByRole('navigation', { name: '本页目录' })
      .getByRole('link')
      .first()
      .click();
    await expect(page).toHaveURL(/remote-ssh\.html#.+/);
  }
  await page.reload();
  await expect(page.locator('main h1')).toContainText('SSH');
  await page.getByRole('link', { name: '返回首页', exact: true }).click();
  await expect(page).toHaveURL(/^http:\/\/127\.0\.0\.1:16208\/$/);
});

test('源仓库增加章节并修改正文，刷新同一份官网即可读取新版', async ({
  page,
}) => {
  let updated = false;
  const source =
    'https://raw.githubusercontent.com/linkease/doc.linkease.com/master/docs/';
  await page.route(source + '**', (route) => {
    const path = route.request().url().slice(source.length);
    const config =
      "module.exports = () => ({sidebar:{'/zh/guide/ddnsto/':[{children:[['','总览']" +
      (updated ? ",['new-page','新教程']" : '') +
      ']}]}})';
    const text =
      path === '.vuepress/config.js'
        ? config
        : path.endsWith('/README.md')
          ? '# ' + (updated ? '更新后的总览' : '初始总览')
          : '## 新教程正文\n\n[回到总览](./README.md)';
    return route.fulfill({ contentType: 'text/plain', body: text });
  });
  await page.goto('/docs/');
  await expect(page.locator('main h1')).toHaveText('初始总览');
  updated = true;
  await page.reload();
  await expect(page.locator('main h1')).toHaveText('更新后的总览');
  if (await page.locator('.docs-mobile-toggle').isVisible())
    await page.locator('.docs-mobile-toggle').click();
  await page
    .getByRole('navigation', { name: '文档分类' })
    .getByRole('link', { name: '新教程' })
    .click();
  await expect(page).toHaveURL(/\/docs\/\?page=new-page\.html$/);
  await expect(page.getByRole('heading', { name: '新教程正文' })).toBeVisible();
  await expect(page.locator('.doc-body a')).toHaveAttribute('href', '/docs/');
});

test('两个在线源均不可用时可重试，恢复后继续阅读当前文章', async ({ page }) => {
  let recovered = false;
  const localRequests: string[] = [];
  page.on('request', (req) => {
    if (new URL(req.url()).pathname.startsWith('/docs/bundled/'))
      localRequests.push(req.url());
  });
  await page.route('https://raw.githubusercontent.com/**', (route) =>
    route.abort(),
  );
  await page.route('https://cdn.jsdelivr.net/**', (route) => {
    if (!recovered) return route.abort();
    return route.fulfill({
      contentType: 'text/plain',
      body: route.request().url().endsWith('/config.js')
        ? "({sidebar:{'/zh/guide/ddnsto/':[{children:[['','总览'],['quickstart/install-guide/synology','群晖 NAS']]}]}})"
        : '# 群晖 NAS 安装指南',
    });
  });
  await page.goto('/docs/?page=quickstart/install-guide/synology.html');
  await expect(page.locator('.doc-status')).toHaveText('文档暂时无法加载');
  recovered = true;
  await page.getByRole('button', { name: '重试', exact: true }).click();
  await expect(page.locator('.doc-article h1')).toHaveText('群晖 NAS 安装指南');
  await expect(page.getByRole('searchbox')).toBeVisible();
  await expect(page.locator('main iframe')).toHaveCount(0);
  expect(localRequests).toEqual([]);
});

test('GitHub 超时时从镜像加载同一章节和锚点', async ({ page }) => {
  await page.route('https://raw.githubusercontent.com/**', () => {});
  await page.route('https://cdn.jsdelivr.net/**', (route) =>
    route.fulfill({
      contentType: 'text/plain',
      body: route.request().url().endsWith('/config.js')
        ? "({sidebar:{'/zh/guide/ddnsto/':[{children:[['','总览'],['quickstart/','快速入门']]}]}})"
        : '# 快速入门\n\n## install',
    }),
  );
  const chapter = '/docs/?page=quickstart/#install';
  await page.goto(chapter, { waitUntil: 'domcontentloaded' });
  await expect(page.locator('.doc-body #install')).toHaveText('install', {
    timeout: 4000,
  });
  await expect(page.locator('main iframe')).toHaveCount(0);
  await expect(page).toHaveURL(new URL(chapter, page.url()).href);
});

test('切换期间保留文章和目录，连续选章以最后一次为准，可前进后退', async ({
  page,
}) => {
  let catalogRequests = 0;
  const config =
    "({sidebar:{'/zh/guide/ddnsto/':[{children:[['','总览'],['later','慢章节'],['next','新章节']]}]}})";
  let release!: () => void;
  const held = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route('https://raw.githubusercontent.com/**', async (route) => {
    const url = route.request().url();
    if (url.endsWith('config.js')) {
      catalogRequests++;
      return route.fulfill({ body: config });
    }
    if (url.endsWith('later.md')) await held;
    const markdown = url.endsWith('next.md')
      ? '# 新章节\n\n## 新的小节'
      : url.endsWith('later.md')
        ? '# 慢章节'
        : '# 总览\n\n[慢章节](./later.html) [新章节](./next.html)';
    return route.fulfill({ body: markdown });
  });
  await page.goto('/docs/');
  const initial = page.locator('main h1');
  await expect(initial).toHaveText('总览');
  const nextRequest = page.waitForRequest('**/later.md');
  await page.locator('.doc-body a').first().click();
  await nextRequest;
  await expect(initial).toHaveText('总览');
  await expect(page.locator('.doc-status')).toHaveText('正在切换…');
  await page.locator('.doc-body a').last().click();
  await expect(initial).toHaveText('新章节');
  release();
  await expect(page).toHaveURL(/next\.html$/);
  await page.goBack();
  await expect(initial).toHaveText('总览');
  await page.goForward();
  await expect(initial).toHaveText('新章节');
  await expect(page.locator('.doc-toc a')).toHaveCount(1);
  await expect(page.locator('#doc-categories [aria-current]')).toHaveText(
    '新章节',
  );
  expect(catalogRequests).toBe(1);
});

test('备用文章加载完成前仍可阅读上一章', async ({ page }) => {
  const config =
    "({sidebar:{'/zh/guide/ddnsto/':[{children:[['','总览'],['next','下一篇']]}]}})";
  await page.route('https://raw.githubusercontent.com/**', (route) => {
    const url = route.request().url();
    if (url.endsWith('next.md')) return route.abort();
    return route.fulfill({
      body: url.endsWith('config.js')
        ? config
        : '# 总览\n\n[下一篇](./next.html)',
    });
  });
  let release!: () => void;
  const held = new Promise<void>((resolve) => {
    release = resolve;
  });
  const mirror =
    '**/gh/linkease/doc.linkease.com@master/docs/zh/guide/ddnsto/next.md';
  await page.route(mirror, async (route) => {
    await held;
    return route.fulfill({ contentType: 'text/plain', body: '# 下一篇' });
  });
  await page.goto('/docs/');
  const articleRequest = page.waitForRequest(mirror);
  await page.locator('.doc-body a').click();
  await articleRequest;
  await expect(page.locator('.doc-article h1')).toBeVisible();
  await expect(page.locator('.doc-article h1')).toHaveText('总览');
  release();
  await expect(page.locator('.doc-article h1')).toHaveText('下一篇');
  await expect(page.locator('.docs-nav')).toBeVisible();
  await page.goBack();
  await expect(page.locator('.doc-article h1')).toBeVisible();
  await expect(page.locator('.doc-article h1')).toHaveText('总览');
});

test('教程外链在新页签打开，章节链接和页内锚点保留在当前页', async ({
  page,
  context,
}) => {
  const external = 'https://bbs.ikuai8.com/thread-121904-1-1.html';
  const text = [
    '# 爱快路由器安装指南',
    '[官方教程](//bbs.ikuai8.com/thread-121904-1-1.html)',
    '[快速入门](https://doc.istoreos.com/zh/guide/ddnsto/quickstart/)',
    '[安装步骤](#安装步骤)',
    '## 安装步骤',
  ].join('\n\n');
  await page.route('https://raw.githubusercontent.com/**', (route) =>
    route.fulfill({
      body: route.request().url().endsWith('config.js')
        ? "({sidebar:{'/zh/guide/ddnsto/':[{children:[['','总览']]}]}})"
        : text,
    }),
  );
  await context.route(external, (route) => route.fulfill({ body: '外部教程' }));
  await page.goto('/docs/?page=quickstart/install-guide/ikuai.html');
  const links = page.locator('.doc-body');
  const original = page.url();
  const [popup] = await Promise.all([
    page.waitForEvent('popup'),
    links.getByRole('link', { name: '官方教程' }).click(),
  ]);
  await expect(popup).toHaveURL(external);
  expect(await popup.evaluate(() => window.opener === null)).toBe(true);
  await popup.close();
  await expect(page).toHaveURL(original);
  await links.getByRole('link', { name: '安装步骤' }).click();
  expect(decodeURIComponent(new URL(page.url()).hash)).toBe('#安装步骤');
  await links.getByRole('link', { name: '快速入门' }).click();
  await expect(page).toHaveURL(/\/docs\/\?page=quickstart\/$/);
});

test('GitHub 稍慢而镜像不可用时仍能显示原站正文', async ({ page }) => {
  let release!: () => void;
  const held = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route('https://raw.githubusercontent.com/**', async (route) => {
    const config = route.request().url().endsWith('config.js');
    if (!config) await held;
    await route.fulfill({
      body: config
        ? "({sidebar:{'/zh/guide/ddnsto/':[{children:[['','总览']]}]}})"
        : '# 总览',
    });
  });
  await page.route('https://cdn.jsdelivr.net/**', (route) => route.abort());
  const mirrorFailed = page.waitForEvent(
    'requestfailed',
    (req) =>
      req.url().includes('cdn.jsdelivr.net') &&
      req.url().endsWith('/README.md'),
  );
  await page.goto('/docs/', { waitUntil: 'domcontentloaded' });
  await mirrorFailed;
  release();
  await expect(page.locator('main h1')).toHaveText('总览');
  await expect(page.locator('.doc-retry')).toBeHidden();
});

test('镜像正文缺图时从 GitHub 取图且单张坏图不会循环请求', async ({ page }) => {
  const attempts: string[] = [];
  await page.route('https://raw.githubusercontent.com/**', (route) => {
    const url = route.request().url();
    if (!url.endsWith('.png')) return route.abort();
    attempts.push('github/' + url.split('/').pop());
    if (url.endsWith('missing.png')) return route.abort();
    return route.fulfill({
      contentType: 'image/png',
      body: Buffer.from(
        'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aY1UAAAAASUVORK5CYII=',
        'base64',
      ),
    });
  });
  await page.route('https://cdn.jsdelivr.net/**', (route) => {
    const url = route.request().url();
    if (url.endsWith('.png')) {
      attempts.push('cdn/' + url.split('/').pop());
      return route.abort();
    }
    return route.fulfill({
      body: url.endsWith('config.js')
        ? "({sidebar:{'/zh/guide/ddnsto/':[{children:[['','总览']]}]}})"
        : '# 总览\n\n![示例](example.png) ![缺图](missing.png)',
    });
  });
  await page.goto('/docs/');
  const images = page.locator('.doc-body img');
  await expect(images.first()).toHaveJSProperty('naturalWidth', 1);
  await expect.poll(() => attempts.includes('github/missing.png')).toBe(true);
  expect([...attempts].sort()).toEqual([
    'cdn/example.png',
    'cdn/missing.png',
    'github/example.png',
    'github/missing.png',
  ]);
});

test('搜索索引遇到断网时提示不完整，恢复后可重搜小节', async ({ page }) => {
  let online = false;
  let recoveredReads = 0;
  await page.route('https://raw.githubusercontent.com/**', (route) => {
    const url = route.request().url();
    if (url.endsWith('config.js'))
      return route.fulfill({
        body: "({sidebar:{'/zh/guide/ddnsto/':[{children:[['','总览'],['device','设置']]}]}})",
      });
    if (url.endsWith('/device.md')) {
      if (!online) return route.abort();
      recoveredReads++;
      return route.fulfill({ body: '# 设置\n\n## 密钥校验' });
    }
    return route.fulfill({ body: '# 总览' });
  });
  await page.route('https://cdn.jsdelivr.net/**', (route) => route.abort());
  await page.goto('/docs/');
  const search = page.getByRole('searchbox');
  await search.fill('密钥校验');
  await expect(page.locator('#doc-results p')).toHaveText(/部分章节暂未搜索/);
  online = true;
  await search.fill('');
  await search.fill('密钥校验');
  await expect(page.locator('#doc-results a:visible')).toHaveText('设置');
  expect(recoveredReads).toBe(1);
});

test('浏览器后退和前进恢复各自位置，后退断网时清除错误正文并可原位重试', async ({
  page,
}) => {
  let offline = false;
  await page.route('https://cdn.jsdelivr.net/**', (route) => route.abort());
  await page.route('https://raw.githubusercontent.com/**', (route) => {
    const url = route.request().url();
    if (url.endsWith('config.js'))
      return route.fulfill({
        body: "({sidebar:{'/zh/guide/ddnsto/':[{children:[['','第一篇'],['second','第二篇']]}]}})",
      });
    const first = url.endsWith('README.md');
    if (offline && first) return route.abort();
    const title = first ? '第一篇' : '第二篇';
    return route.fulfill({
      body:
        '# ' +
        title +
        '\n\n[切换章节](./second.html)\n\n' +
        (title + '的内容\n\n').repeat(160),
    });
  });
  await page.goto('/docs/');
  await expect(page.locator('main h1')).toHaveText('第一篇');
  await page.evaluate(() =>
    window.scrollTo({ top: 1250, behavior: 'instant' }),
  );
  await page
    .locator('.doc-body a')
    .evaluate((link) => (link as HTMLAnchorElement).click());
  await expect(page.locator('main h1')).toHaveText('第二篇');
  await page.evaluate(() => window.scrollTo({ top: 680, behavior: 'instant' }));
  await page.goBack();
  await expect(page.locator('main h1')).toHaveText('第一篇');
  await expect.poll(() => page.evaluate(() => scrollY)).toBe(1250);
  await page.goForward();
  await expect(page.locator('main h1')).toHaveText('第二篇');
  await expect.poll(() => page.evaluate(() => scrollY)).toBe(680);
  offline = true;
  await page.goBack();
  await expect(page.locator('.doc-retry')).toBeVisible();
  await expect(page).toHaveURL(/\/docs\/$/);
  await expect(page.locator('main h1')).toHaveText('第一篇');
  await expect(page.locator('.doc-body')).toBeEmpty();
  offline = false;
  await page.locator('.doc-retry').click();
  await expect(page.locator('.doc-body')).toContainText('第一篇的内容');
  await expect.poll(() => page.evaluate(() => scrollY)).toBe(1250);
});

test('慢速重新加载长图时仍恢复到图中原位置', async ({ page }) => {
  const chapter = '/docs/?page=second.html';
  let holdImage = false;
  let release!: () => void;
  const held = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route('https://raw.githubusercontent.com/**', async (route) => {
    const url = route.request().url();
    if (url.endsWith('config.js'))
      return route.fulfill({
        body: "({sidebar:{'/zh/guide/ddnsto/':[{children:[['','图文'],['second','第二篇']]}]}})",
      });
    if (url.endsWith('tall.svg')) {
      if (holdImage) await held;
      return route.fulfill({
        contentType: 'image/svg+xml',
        headers: { 'Cache-Control': 'no-store' },
        body: '<svg xmlns="http://www.w3.org/2000/svg" width="300" height="3500"></svg>',
      });
    }
    return route.fulfill({
      body: url.endsWith('README.md')
        ? '# 图文\n\n[下一篇](./second.html)\n\n![长图](tall.svg)'
        : '# 第二篇',
    });
  });
  await page.goto('/docs/');
  await expect(page.locator('.doc-body img')).toHaveJSProperty(
    'naturalHeight',
    3500,
  );
  await page.evaluate(() =>
    window.scrollTo({ top: 1600, behavior: 'instant' }),
  );
  await page
    .locator('.doc-body a')
    .evaluate((el) => (el as HTMLAnchorElement).click());
  await expect(page).toHaveURL(new URL(chapter, page.url()).href);
  holdImage = true;
  await page.goBack();
  try {
    await expect(page.locator('main h1')).toHaveText('图文');
    await expect.poll(() => page.evaluate(() => scrollY)).toBe(1600);
  } finally {
    release();
  }
});
