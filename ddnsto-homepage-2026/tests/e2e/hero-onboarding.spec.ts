import { test, expect } from '@playwright/test';

test('首屏说明的每行文字都在文案栏内', async ({ page }) => {
  await page.goto('/');
  const fitsColumn = await page.locator('.hero-value').evaluate((paragraph) => {
    const text = document.createRange();
    text.selectNodeContents(paragraph);
    const column = paragraph.getBoundingClientRect();
    return Array.from(text.getClientRects()).every(
      (line) => line.left >= column.left - 1 && line.right <= column.right + 1,
    );
  });
  expect(fitsColumn).toBe(true);
});

test('首屏三步键盘与快速切换保持单一面板，模拟不发业务请求', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  const requests: string[] = [];
  page.on('request', (r) => {
    if (['fetch', 'xhr'].includes(r.resourceType()) && !r.url().includes('/@'))
      requests.push(r.url());
  });
  const tabs = page.locator('[data-hero-step]');
  await tabs.nth(0).focus();
  await page.keyboard.press('ArrowRight');
  await expect(tabs.nth(1)).toBeFocused();
  await expect(tabs.nth(1)).toHaveAttribute('aria-selected', 'true');
  await expect(page.locator('.story-console')).toBeVisible();
  await page.keyboard.press('End');
  await expect(page.locator('.access-pair')).toBeVisible();
  await page.keyboard.press('Home');
  await expect(page.locator('.install-story')).toBeVisible();
  for (const i of [2, 0, 1, 2]) await tabs.nth(i).click();
  await expect(page.locator('[data-hero-panel]:visible')).toHaveCount(1);
  await expect(page.locator('[data-hero-panel="2"]')).toBeVisible();
  expect(requests).toEqual([]);
});

test('首屏安装入口选择正确设备，脚本入口可达', async ({ page }) => {
  await page.goto('/');
  for (const id of ['windows', 'macos', 'asusgo', 'openwrt']) {
    await page.locator(`.hero-copy [data-install-platform="${id}"]`).click();
    await expect(page).toHaveURL(new RegExp(`platform=${id}#devices$`));
    await expect(page.locator(`[data-platform="${id}"]`)).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    await expect(page.locator(`[data-guide="${id}"]`)).toBeVisible();
  }
  await page.getByRole('link', { name: '更多安装方式', exact: true }).click();
  await expect(page.locator('[data-platform]').first()).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await expect(
    page.locator('.hero-copy [data-install-platform="windows"]'),
  ).toContainText('Windows 安装');
  await page.locator('.hero-install-links a[href="#install-options"]').click();
  await expect(page).toHaveURL(/#install-options$/);
  await expect(page.locator('[data-platform=terminal-unix]')).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await expect(
    page.getByRole('button', { name: '扫码获取安装命令', exact: true }),
  ).toBeVisible();
});

test('轮播在离屏、焦点、手动暂停和后台停止', async ({ page }) => {
  await page.goto('/');
  const hero = page.locator('hero-onboarding');
  await expect(hero).toHaveAttribute('data-running', 'true');
  await page.locator('[data-hero-step="0"]').focus();
  await expect(hero).toHaveAttribute('data-running', 'false');
  await page.locator('.hero-motion-toggle').click();
  await expect(page.locator('.hero-motion-toggle')).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await page.locator('.hero h1').click();
  await page.mouse.move(0, 0);
  await expect(hero).toHaveAttribute('data-running', 'false');
  await page.locator('.hero-motion-toggle').focus();
  await page.locator('.hero-motion-toggle').click();
  await page.locator('.hero h1').click();
  await page.mouse.move(0, 0);
  await expect(hero).toHaveAttribute('data-running', 'true');
  await page.evaluate(() => {
    Object.defineProperty(document, 'hidden', {
      configurable: true,
      get: () => true,
    });
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await expect(hero).toHaveAttribute('data-running', 'false');
  await page.evaluate(() => {
    Object.defineProperty(document, 'hidden', {
      configurable: true,
      get: () => false,
    });
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await expect(hero).toHaveAttribute('data-running', 'true');
  await page.locator('#devices').scrollIntoViewIfNeeded();
  await expect(hero).toHaveAttribute('data-running', 'false');
});

test('macOS 优先安装，iPad 不误判为 Mac', async ({ browser, baseURL }) => {
  for (const touch of [0, 5]) {
    const context = await browser.newContext();
    await context.addInitScript((value) => {
      Object.defineProperty(navigator, 'platform', { get: () => 'MacIntel' });
      Object.defineProperty(navigator, 'maxTouchPoints', { get: () => value });
    }, touch);
    const page = await context.newPage();
    await page.goto(baseURL!);
    await expect(page.locator('.hero-download.primary')).toHaveAttribute(
      'data-download',
      touch ? 'windows' : 'macos',
    );
    await context.close();
  }
});

test('鼠标在首屏选择步骤后暂停，移出立即从当前步骤继续轮播', async ({
  page,
}) => {
  await page.goto('/');
  const hero = page.locator('hero-onboarding');
  await page.locator('[data-hero-step="2"]').click();
  const panel = hero.locator('[data-hero-panel="2"]');
  await panel.evaluate((element) => {
    for (const animation of element.getAnimations({ subtree: true })) {
      animation.currentTime = 2250;
    }
  });
  await panel.click({ position: { x: 5, y: 5 } });
  await expect(hero.locator('.access-loading').first()).toBeVisible();
  await expect(hero.locator('.access-page').first()).toHaveCSS('opacity', '0');
  await expect(hero).toHaveAttribute('data-running', 'false');
  await expect(hero).toHaveAttribute('data-hero-active', '2');
  await page.mouse.move(0, 0);
  await expect(hero).toHaveAttribute('data-running', 'true');
  await expect(hero).toHaveAttribute('data-hero-active', '2');
  await expect(hero.locator('.access-loading').first()).toBeVisible();
  await expect(hero).toHaveAttribute('data-hero-active', '0', {
    timeout: 7000,
  });
});

test('反复悬停保留首屏画面进度和当前步骤剩余时间', async ({ page }) => {
  await page.goto('/');
  const hero = page.locator('hero-onboarding');
  const story = hero.locator('.story-asus');
  await story.scrollIntoViewIfNeeded();
  const animation = await story.evaluateHandle((el) => el.getAnimations()[0]);
  const elapsed = () => animation.evaluate((a) => Number(a.currentTime));
  await expect.poll(elapsed).toBeGreaterThan(2000);
  for (let i = 0; i < 2; i++) {
    await hero.hover();
    if (i === 1) await hero.getByRole('tab').first().click();
    await expect(hero.getByRole('link', { name: 'ASUS 华硕' })).toBeVisible();
    await expect
      .poll(() => animation.evaluate((a) => a.playState))
      .toBe('paused');
    const held = await elapsed();
    await page.waitForTimeout(300);
    expect(await elapsed()).toBeCloseTo(held, 0);
    await page.mouse.move(0, 0);
    await expect.poll(elapsed).toBeGreaterThan(held + 100);
    await expect(hero).toHaveAttribute('data-hero-active', '0');
  }
  const remaining = 5000 - (await elapsed());
  await expect(hero).toHaveAttribute('data-hero-active', '1', {
    timeout: remaining + 1000,
  });
});

test('首屏平台选择打开对应安装指南', async ({ page, isMobile }) => {
  test.slow(); // Each platform selection scrolls between the hero and its guide.
  await page.goto('/');
  const hero = page.locator('hero-onboarding');
  const picker = hero.getByRole('navigation', { name: '选择平台查看安装方法' });
  await hero.getByRole('tab').first().click();
  const links = picker.getByRole('link');
  await expect(links).toHaveCount(17);
  await expect(picker.getByText(/Koolcenter Lede|ReadyNAS/i)).toHaveCount(0);
  for (const link of await links.all()) {
    const id = await link.getAttribute('data-install-platform');
    const name = await link.innerText();
    if (isMobile) await link.tap();
    else await link.click();
    await expect(page).toHaveURL(new RegExp(`platform=${id}#platform-guide$`));
    const title = page.locator('[data-platform-title]');
    await expect(title).toHaveText(
      id === 'asusgo' ? 'ASUSGO/KoolCenter 官改/梅林' : name,
    );
    await expect(title).toBeFocused();
    if (isMobile) await expect(hero).toHaveAttribute('data-paused', 'true');
  }
});
