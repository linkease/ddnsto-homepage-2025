import { test, expect } from '@playwright/test';
import { support } from '../../src/content/commerce';

function catalog(...entries: [string, string][]) {
  return [
    {
      name: '文档总览',
      entries: entries.map(([path, label]) => ({ path, label, headings: [] })),
    },
  ];
}

test('首页文档、章节搜索和锚点均留在官网，深链接可刷新', async ({
  page,
  isMobile,
}) => {
  test.setTimeout(120000);
  const external: string[] = [];
  await page.route(/^https:\/\//, (route) => {
    external.push(route.request().url());
    return route.abort();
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
  await expect(page.locator('main h1')).toHaveText('DDNSTO', {
    timeout: 100000,
  });
  if (isMobile) {
    await expect(page.locator('#doc-categories')).toBeHidden();
    const toggle = page.getByRole('button', { name: '浏览文档目录' });
    const heading = await page.locator('main h1').boundingBox();
    await toggle.tap();
    await expect(page.locator('#doc-categories')).toBeVisible();
    expect(await page.locator('main h1').boundingBox()).toEqual(heading);
    await page.keyboard.press('Escape');
    await expect(toggle).toBeFocused();
    await expect(page.locator('#doc-categories')).toBeHidden();
    await toggle.tap();
  }
  const nav = page.getByRole('navigation', { name: '文档分类' });
  await nav.getByText('🟢 3分钟上手', { exact: true }).click();
  await nav.getByRole('link', { name: 'Windows', exact: true }).click();
  await expect(page.locator('main h1')).toContainText('Windows');
  if (isMobile) await expect(page.locator('#doc-categories')).toBeHidden();
  const image = page.locator('.doc-body img').first();
  await image.scrollIntoViewIfNeeded();
  await expect(image).toHaveAttribute('src', /^\/docs\/content\/images\//);
  await expect
    .poll(() => image.evaluate((el) => (el as HTMLImageElement).naturalWidth))
    .toBeGreaterThan(0);
  const search = page.getByRole('searchbox');
  await search.fill('SSH');
  await page
    .locator('#doc-results a:visible')
    .filter({ hasText: /SSH/i })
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
  expect(
    external.filter((url) =>
      /(?:doc\.istoreos|doc\.linkease|github|jsdelivr)/i.test(url),
    ),
  ).toEqual([]);
  await page.getByRole('link', { name: '返回首页', exact: true }).click();
  await expect(page).toHaveURL(/^http:\/\/127\.0\.0\.1:16208\/$/);
});

test('切换期间保留文章和目录，连续选章以最后一次为准，可前进后退', async ({
  page,
}) => {
  let catalogRequests = 0;
  let release!: () => void;
  const held = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route('**/docs/content/**', async (route) => {
    const url = route.request().url();
    if (url.endsWith('catalog.json')) {
      catalogRequests++;
      return route.fulfill({
        json: catalog(
          ['', '总览'],
          ['later.html', '慢章节'],
          ['next.html', '新章节'],
        ),
      });
    }
    if (url.endsWith('later.json')) await held;
    const html = url.endsWith('next.json')
      ? '<h1>新章节</h1><h2 id="new">新的小节</h2>'
      : url.endsWith('later.json')
        ? '<h1>慢章节</h1>'
        : '<h1>总览</h1><a href="./later.html">慢章节</a> <a href="./next.html">新章节</a>';
    return route.fulfill({ json: html });
  });
  await page.goto('/docs/');
  const initial = page.locator('main h1');
  await expect(initial).toHaveText('总览');
  const nextRequest = page.waitForRequest('**/later.json');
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

test('教程外链在新页签打开，章节链接和页内锚点保留在当前页', async ({
  page,
  context,
}) => {
  const external = 'https://bbs.ikuai8.com/thread-121904-1-1.html';
  await page.route('**/docs/content/**', (route) =>
    route.fulfill({
      json: route.request().url().endsWith('catalog.json')
        ? catalog(
            ['quickstart/install-guide/ikuai.html', '爱快'],
            ['quickstart/', '快速入门'],
          )
        : '<h1>爱快路由器安装指南</h1><a href="//bbs.ikuai8.com/thread-121904-1-1.html">官方教程</a><a href="/zh/guide/ddnsto/quickstart/">快速入门</a><a href="#安装步骤">安装步骤</a><h2 id="安装步骤">安装步骤</h2>',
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

test('浏览器后退和前进恢复各自位置，后退断网时清除错误正文并可原位重试', async ({
  page,
}) => {
  let offline = false;
  await page.route('**/docs/content/**', (route) => {
    const url = route.request().url();
    if (url.endsWith('catalog.json'))
      return route.fulfill({
        json: catalog(['', '第一篇'], ['second.html', '第二篇']),
      });
    const first = url.endsWith('/index.json');
    if (offline && first) return route.abort();
    const title = first ? '第一篇' : '第二篇';
    return route.fulfill({
      json:
        `<h1>${title}</h1><a href="./second.html">切换章节</a>` +
        `<p>${title}的内容</p>`.repeat(160),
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

test('文档工具栏可在阅读时打开 AI 助手并保留章节位置', async ({
  page,
  context,
}) => {
  await page.route('**/docs/content/**', (route) =>
    route.fulfill({
      json: route.request().url().endsWith('catalog.json')
        ? catalog(['guide.html', '教程'])
        : '<h1>教程</h1>' + '<p>章节正文</p>'.repeat(120),
    }),
  );
  await context.route(support.ai, (route) =>
    route.fulfill({ body: 'AI 助手' }),
  );
  await page.goto('/docs/?page=guide.html');
  await expect(page.locator('main h1')).toHaveText('教程');
  await page.evaluate(() => window.scrollTo({ top: 650, behavior: 'instant' }));
  const assistant = page
    .locator('.docs-tools')
    .getByRole('link', { name: 'AI 助手', exact: true });
  await expect(assistant).toBeInViewport();
  const before = await page.evaluate(() => scrollY);
  const [popup] = await Promise.all([
    page.waitForEvent('popup'),
    assistant.click(),
  ]);
  await expect(popup).toHaveURL(support.ai);
  await popup.close();
  await expect(page).toHaveURL(/page=guide\.html$/);
  expect(await page.evaluate(() => scrollY)).toBe(before);
});

test('慢速重新加载长图时仍恢复到图中原位置', async ({ page }) => {
  const chapter = '/docs/?page=second.html';
  let holdImage = false;
  let release!: () => void;
  const held = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route('**/docs/content/**', async (route) => {
    const url = route.request().url();
    if (url.endsWith('catalog.json'))
      return route.fulfill({
        json: catalog(['', '图文'], ['second.html', '第二篇']),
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
      json: url.endsWith('/index.json')
        ? '<h1>图文</h1><a href="./second.html">下一篇</a><img src="/docs/content/images/tall.svg" alt="长图">'
        : '<h1>第二篇</h1>',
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
