import { test, expect } from '@playwright/test';
import {
  choosePlatform,
  prepareAuthenticatedCommand,
  TEST_DEVICE_TOKEN,
  mockInstallScan,
} from './install-helpers';

test('homepage QR login renders the device token, clears on cancel and does not persist credentials', async ({
  page,
}) => {
  const calls = await mockInstallScan(page);
  let finishPoll: () => void = () => {};
  const scanned = new Promise<void>((resolve) => {
    finishPoll = resolve;
  });
  await page.context().addCookies([
    {
      name: 'sessionid',
      value: 'console-fixture',
      url: 'http://127.0.0.1:16208',
    },
  ]);
  await page.route('**/api/auth/install-scan/status/', async (route) => {
    await scanned;
    await route.fulfill({
      json: { status: 'ready' },
    });
  });
  await page.goto('/?platform=terminal-unix#devices');
  await expect(page.locator('[data-copy-id=primary]')).toBeDisabled();
  await page
    .getByRole('button', { name: '扫码获取安装命令', exact: true })
    .click();
  const dialog = page.getByRole('dialog', { name: '微信扫码确认账号' });
  await expect(dialog.locator('[data-login-qr]')).toBeVisible();
  await expect(dialog.locator('[data-auth-status]')).toContainText(
    '未注册账号将自动注册',
  );
  expect(await dialog.evaluate((el) => el.matches(':modal'))).toBe(true);
  await expect(page.locator('[data-login-qr]')).toHaveAttribute(
    'src',
    /^data:image\/png/,
  );
  finishPoll();
  await expect(page.locator('[data-scan-state=ready]')).toBeVisible();
  await expect(page.locator('.si-command')).toContainText(TEST_DEVICE_TOKEN);
  expect(await page.locator('body').textContent()).not.toContain(
    'proof-fixture',
  );
  const persisted = await page.evaluate(() =>
    JSON.stringify({
      local: { ...localStorage },
      session: { ...sessionStorage },
      url: location.href,
    }),
  );
  expect(persisted).not.toContain(TEST_DEVICE_TOKEN);
  await page.getByRole('button', { name: '清除本页令牌' }).click();
  await expect(page.locator('.si-command')).toBeEmpty();
  await expect(page.locator('#manual-primary')).toHaveValue('');
  await expect(page.locator('[data-copy-id=primary]')).toBeDisabled();
  expect(
    (await page.context().cookies()).find((c) => c.name === 'sessionid')?.value,
  ).toBe('console-fixture');
  // A second click must allocate another session and show QR before polling finishes.
  await page.unroute('**/api/auth/install-scan/status/');
  await page.route('**/api/auth/install-scan/status/', async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 500));
    await route.fulfill({ json: { status: 'pending' } }).catch(() => {});
  });
  await page
    .getByRole('button', { name: '扫码获取安装命令', exact: true })
    .click();
  await expect(page.locator('[data-login-qr]')).toBeVisible();
  expect(calls.filter((c) => c === 'start')).toHaveLength(2);
  await expect(page.locator('.si-command')).toBeEmpty();
  await page.getByRole('button', { name: '关闭扫码弹窗', exact: true }).click();
  await page.reload();
  await page
    .getByRole('button', { name: '扫码获取安装命令', exact: true })
    .click();
  await expect(page.locator('[data-login-qr]')).toBeVisible();
  expect(calls.filter((c) => c === 'start')).toHaveLength(3);
  await expect(page.locator('.si-command')).toBeEmpty();
  await page.getByRole('button', { name: '关闭扫码弹窗', exact: true }).click();
});

test('invalid token cannot enable commands; retry and platform change clear credentials', async ({
  page,
}) => {
  await page.goto('/?platform=terminal-windows#devices');
  await prepareAuthenticatedCommand(page);
  await choosePlatform(page, 'terminal-unix');
  await expect(page.locator('.si-command')).toBeEmpty();
  await page.route('**/api/auth/install-scan/redeem/', (route) =>
    route.fulfill({ json: [{ id: 1, token: 'bad\ntoken' }] }),
  );
  await page
    .getByRole('button', { name: '扫码获取安装命令', exact: true })
    .click();
  await expect(page.locator('[data-auth-status]')).toContainText(
    '设备令牌格式异常',
  );
  await expect(page.locator('[data-copy-id=primary]')).toBeDisabled();
  await expect(page.locator('[data-scan-state=ready]')).toBeHidden();
  await page.route('**/api/auth/install-scan/redeem/', (route) =>
    route.fulfill({ json: [{ id: 1, token: TEST_DEVICE_TOKEN }] }),
  );
  await page.getByRole('button', { name: '刷新二维码', exact: true }).click();
  await expect(page.locator('[data-scan-state=ready]')).toBeVisible();
  await page.evaluate(() => window.dispatchEvent(new Event('pagehide')));
  await expect(page.locator('.si-command')).toBeEmpty();
  await expect(page.locator('#manual-primary')).toHaveValue('');
});

test('leaving the platform during profile fetch discards late credentials', async ({
  page,
}) => {
  await mockInstallScan(page);
  let release: () => void = () => {};
  let requested = false;
  const pending = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route('**/api/auth/install-scan/redeem/', async (route) => {
    requested = true;
    await pending;
    await route
      .fulfill({ json: [{ id: 1, token: TEST_DEVICE_TOKEN }] })
      .catch(() => {});
  });
  await page.goto('/?platform=terminal-unix#devices');
  await page
    .getByRole('button', { name: '扫码获取安装命令', exact: true })
    .click();
  await expect.poll(() => requested).toBe(true);
  await page.keyboard.press('Escape');
  await expect(
    page.getByRole('dialog', { name: '微信扫码确认账号' }),
  ).toBeHidden();
  await choosePlatform(page, 'linux');
  await page.locator('[data-method=script]').click();
  release();
  await page.waitForTimeout(200);
  await expect(
    page.locator('desktop-install-flow[method=script] [data-flow-panel="0"]'),
  ).toBeVisible();
  await expect(page.locator('.si-command')).toBeEmpty();
  await expect(page.locator('[data-copy-id=primary]')).toBeDisabled();
});
