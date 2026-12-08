import { test, expect } from '@playwright/test';
test('功能图示可见时循环，后台暂停，减少动效保持静态', async ({ page }) => {
  await page.goto('/');
  const card = page.locator('#features .feature-card').first();
  await card.scrollIntoViewIfNeeded();
  await expect(card).toHaveAttribute('data-visible', '');
  await page.mouse.move(0, 0);
  const meter = card.locator('.meters b').first();
  await expect
    .poll(() =>
      meter.evaluate((n) =>
        n.getAnimations().some((a) => a.playState === 'running'),
      ),
    )
    .toBe(true);
  await page.evaluate(() => {
    Object.defineProperty(document, 'hidden', {
      configurable: true,
      value: true,
    });
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await expect
    .poll(() =>
      meter.evaluate((n) =>
        n.getAnimations().every((a) => a.playState === 'paused'),
      ),
    )
    .toBe(true);
  await page.evaluate(() => {
    Object.defineProperty(document, 'hidden', {
      configurable: true,
      value: false,
    });
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect
    .poll(() => meter.evaluate((n) => n.getAnimations().length))
    .toBe(0);
  await page.locator('.logo').first().focus();
  await page.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }));
  await expect(card).not.toHaveAttribute('data-visible', '');
});

test('四张卡片在当前标签打开站内教程，悬停与聚焦显示覆盖层', async ({
  page,
  isMobile,
}) => {
  await page.goto('/');
  const cards = page.locator('#features .feature-card');
  const urls = [
    '/docs/?page=quickstart/',
    '/docs/?page=scenarios/remote-desktop.html',
    '/docs/?page=scenarios/remote-ssh.html',
    '/docs/?page=scenarios/file-management.html',
  ];
  const homeURL = page.url();
  for (let i = 0; i < 4; i++) {
    const card = cards.nth(i),
      link = card.locator('.feature-link');
    await card.scrollIntoViewIfNeeded();
    await expect(link).toHaveAttribute('href', urls[i]);
    await expect(link).not.toHaveAttribute('target', '_blank');
    await expect(link).toContainText('查看教程');
    if (!isMobile) {
      await page.mouse.move(0, 0);
      await expect(link).toHaveCSS('opacity', '0');
      await card.hover();
      await expect(link).toHaveCSS('opacity', '1');
      const c = await card.boundingBox(),
        l = await link.boundingBox();
      expect(Math.abs(c!.width - l!.width)).toBeLessThanOrEqual(2);
      expect(Math.abs(c!.height - l!.height)).toBeLessThanOrEqual(2);
    }
    await link.focus();
    await expect(link).toHaveCSS('opacity', '1');
    await link.click();
    await expect(page).toHaveURL(new URL(urls[i], homeURL).href);
    await page.goBack();
    await page.locator('.logo').first().focus();
  }
});

test('远程桌面和文件鼠标轨迹、菜单时序及终端滚动与设计一致', async ({
  page,
}) => {
  await page.goto('/');
  await page.locator('.feature-grid').scrollIntoViewIfNeeded();
  await page.mouse.move(0, 0);
  const desktop = page.locator('.desktop-pointer');
  await expect
    .poll(() => desktop.evaluate((n) => n.getAnimations().length))
    .toBe(1);
  const freeze = async (selector: string, time: number) =>
    page.locator(selector).evaluate((n, time) => {
      for (const a of n.getAnimations()) {
        a.pause();
        a.currentTime = time;
      }
    }, time);
  await freeze('.desktop-pointer', 1400);
  await expect(desktop).toHaveCSS('left', '40px');
  await expect(desktop).toHaveCSS('top', '40px');
  await freeze('.desktop-pointer', 3200);
  await expect(desktop).toHaveCSS('left', '112px');
  await freeze('.file-pointer', 1400);
  await expect(page.locator('.file-pointer')).toHaveCSS('left', '80px');
  await expect(page.locator('.file-pointer')).toHaveCSS('top', '60px');
  await freeze('.demo-menu', 1000);
  await expect(page.locator('.demo-menu')).toHaveCSS('opacity', '0');
  await freeze('.demo-menu', 2200);
  await expect(page.locator('.demo-menu')).toHaveCSS('opacity', '1');
  await freeze('.terminal-log', 7500);
  const offset = await page
    .locator('.terminal-log')
    .evaluate((n) => new DOMMatrix(getComputedStyle(n).transform).m42);
  expect(offset).toBeLessThan(-100);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
});

test('鼠标打开教程返回后移开即隐藏遮罩，键盘聚焦仍可查看教程', async ({
  page,
  isMobile,
}) => {
  test.skip(isMobile, '触屏端使用常显按钮，不使用悬停遮罩');
  await page.goto('/');
  for (const link of await page.locator('.feature-link').all()) {
    await link.scrollIntoViewIfNeeded();
    await link.hover();
    await link.click();
    await expect(page).toHaveURL(/\/docs\//);
    await page.goBack();
    await page.mouse.move(0, 0);
    await expect(link).toHaveCSS('opacity', '0');
    await link.focus();
    await page.keyboard.press('Tab');
    await page.keyboard.press('Shift+Tab');
    await expect(link).toBeFocused();
    await expect(link).toHaveCSS('opacity', '1');
    await page.locator('.logo').first().click();
  }
});
