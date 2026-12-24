import { test, expect } from '@playwright/test';
import {
  aiPrompt,
  installCommand,
  windowsCommand,
  wgetCommand,
  downloadCommand,
} from '../../src/content/installMethods';
import {
  mockInstallScan,
  prepareAuthenticatedCommand,
  authenticatedCommand,
  TEST_DEVICE_TOKEN,
} from './install-helpers';
test('method keyboard selection, unsupported platform recovery and terminal entries reset scan state', async ({
  page,
}) => {
  await page.route('**/api/auth/install-scan/start/', (route) =>
    route.fulfill({ status: 503, json: {} }),
  );
  const requests: string[] = [];
  page.on('request', (r) => {
    if (!['127.0.0.1', 'localhost'].includes(new URL(r.url()).hostname))
      requests.push(r.url());
  });
  await page.goto('/#devices');
  const tabs = page.locator('[data-method]:visible');
  await tabs.first().focus();
  await page.keyboard.press('ArrowRight');
  await expect(tabs.nth(1)).toBeFocused();
  const flow = page.locator('desktop-install-flow[method=script]');
  const acquire = flow.getByRole('button', {
    name: '复制安装命令',
    exact: true,
  });
  await acquire.click();
  await expect(flow.locator('[data-flow-auth-status]')).toContainText(
    '请求失败',
  );
  await flow.getByRole('button', { name: '关闭扫码弹窗' }).click();
  await mockInstallScan(page);
  await acquire.click();
  await expect(flow.locator('[data-flow-dialog-output]')).toHaveValue(
    /device-token-fixture/,
  );
  await flow.getByRole('button', { name: '关闭扫码弹窗' }).click();
  await tabs.nth(2).click();
  await expect(
    page.getByRole('button', { name: '【扫码后自动填入】' }),
  ).toBeVisible();
  await tabs.nth(1).click();
  await expect(acquire).toBeVisible();
  await expect(flow.locator('[data-flow-output]')).toHaveValue('');
  await page.locator('[data-platform=docker]').click();
  await expect(page.locator('[data-method=script]')).toBeHidden();
  await expect(tabs.first()).toHaveText('命令安装');
  await expect(page.locator('[data-method-panel=docker]')).toBeVisible();
  await expect(page.locator('[data-platform=terminal-windows]')).toHaveCount(0);
  await expect(page.locator('[data-platform=windows]')).toBeVisible();
  // The entry is temporarily commented out; its installation flow is retained.
  await page.goto('/?platform=terminal-windows#devices');
  await expect(page.locator('.install-method-tabs')).toBeHidden();
  await expect(page.locator('[data-preparation]')).toContainText('管理员');
  await page
    .getByRole('button', { name: '扫码获取安装命令', exact: true })
    .click();
  await expect(page.locator('[data-scan-state=ready]')).toBeVisible();
  await expect(page.locator('.si-command')).toHaveText(
    authenticatedCommand(windowsCommand),
  );
  await page.locator('[data-platform=terminal-unix]').click();
  await expect(page.locator('[data-scan-state=idle]')).toBeVisible();
  await expect(page.locator('[data-preparation]')).toContainText('不要加 sudo');
  await page.locator('[data-platform=macos]').click();
  await expect(page.locator('[data-method=software]')).toHaveAttribute(
    'aria-selected',
    'true',
  );
  await page.locator('[data-method=script]').focus();
  await page.keyboard.press('Home');
  await expect(page.locator('[data-method=software]')).toBeFocused();
  await expect(page.locator('[data-method-panel=software]')).toBeVisible();
  expect(requests).toEqual([]);
});
test('all commands and AI prompt copy exact text; asynchronous clipboard result cannot alter another platform', async ({
  page,
}) => {
  await page.addInitScript(() =>
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: {
        writeText: async (text: string) => {
          (window as any).copied = text;
        },
      },
    }),
  );
  await page.goto('/?platform=terminal-unix#devices');
  await prepareAuthenticatedCommand(page);
  for (const [key, value] of [
    ['primary', installCommand],
    ['wget', wgetCommand],
    ['download', downloadCommand],
  ]) {
    const block = page.locator(`[data-command-block=${key}]`);
    if (key === 'wget')
      await page
        .getByText('其他下载方式（wget / 下载后执行）', { exact: true })
        .click();
    await block.locator('[data-copy-id]').click();
    expect(await page.evaluate(() => (window as any).copied)).toBe(
      authenticatedCommand(value),
    );
    await expect(block.locator('[data-copy-status]')).toContainText('已复制');
  }
  await page.locator('[data-platform=easepi]').click();
  await page.locator('#method-ai').click();
  const ai = page.locator('desktop-install-flow[method=ai]');
  await ai.getByRole('button', { name: '扫码填入令牌并复制' }).click();
  const expected = aiPrompt.replace(
    '"token"',
    JSON.stringify(TEST_DEVICE_TOKEN),
  );
  await expect(ai.locator('[data-flow-copy-status]')).toHaveText('复制成功');
  expect(await page.evaluate(() => (window as any).copied)).toBe(expected);
  await ai.getByRole('button', { name: '关闭扫码弹窗' }).click();
  await page.evaluate(() => {
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { writeText: () => Promise.reject(new Error('denied')) },
    });
    document.execCommand = () => false;
  });
  await ai.getByRole('button', { name: '复制 AI 安装提示词' }).click();
  await expect(ai.locator('[data-flow-status]')).toContainText('手动复制');
  await expect(ai.locator('[data-flow-output]')).toHaveValue(expected);
  await page.evaluate(() =>
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: {
        writeText: () =>
          new Promise((resolve) => ((window as any).resolveCopy = resolve)),
      },
    }),
  );
  await ai.getByRole('button', { name: '复制 AI 安装提示词' }).click();
  await page.locator('[data-platform=windows]').click();
  await page.evaluate(() => (window as any).resolveCopy());
  await expect(page.locator('[data-platform=windows]')).toBeFocused();
  await expect(ai.locator('[data-flow-status]')).toBeEmpty();
  await expect(ai.locator('[data-flow-output]')).toHaveValue('');
});
