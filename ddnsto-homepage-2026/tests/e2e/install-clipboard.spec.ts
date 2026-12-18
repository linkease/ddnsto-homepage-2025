import { test, expect } from '@playwright/test';
import { mockInstallScan, TEST_DEVICE_TOKEN } from './install-helpers';

test('native clipboard receives the command after a long scan without a second click', async ({
  page,
  context,
}) => {
  await mockInstallScan(page);
  await page.route('**/api/auth/install-scan/status/', async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 6500));
    await route.fulfill({ json: { status: 'ready' } });
  });
  await page.goto('/?platform=macos#devices');
  await page.locator('[data-method=script]').click();
  await page
    .locator('desktop-install-flow[method=script]')
    .getByRole('button', { name: '复制安装命令', exact: true })
    .click();
  // Locator polling/evaluate can synthesize activation in automation. Leave the
  // browser completely untouched until the real click activation has expired.
  await new Promise((resolve) => setTimeout(resolve, 8000));
  const cdp = await context.newCDPSession(page);
  const state = await cdp.send('Runtime.evaluate', {
    expression: `JSON.stringify({active:navigator.userActivation.isActive,status:document.querySelector('desktop-install-flow[method=script] [data-flow-copy-status]').textContent})`,
    userGesture: false,
    returnByValue: true,
  });
  const observed = JSON.parse(state.result.value);
  expect(observed.active).toBe(false);
  expect(observed.status).toBe('复制成功');
  // Grant read only after the write has finished; never pre-grant write access.
  await context.grantPermissions(['clipboard-read']);
  expect(await page.evaluate(() => navigator.clipboard.readText())).toContain(
    TEST_DEVICE_TOKEN,
  );
});

test('cancelling a reserved clipboard write preserves existing clipboard data', async ({
  page,
  context,
}) => {
  await mockInstallScan(page, { emptyPoll: true });
  await page.goto('/?platform=macos#devices');
  await page.locator('[data-method=script]').click();
  await page.evaluate(() =>
    navigator.clipboard.writeText('clipboard-before-cancel'),
  );
  const flow = page.locator('desktop-install-flow[method=script]');
  await flow.getByRole('button', { name: '复制安装命令', exact: true }).click();
  await expect(flow.locator('[data-flow-qr]')).toBeVisible();
  await flow.getByRole('button', { name: '关闭扫码弹窗' }).click();
  await expect(flow.locator('[data-flow-output]')).toHaveValue('');
  await context.grantPermissions(['clipboard-read']);
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(
    'clipboard-before-cancel',
  );
});

test('HTTP scan explains the restriction and the first manual copy actually writes', async ({
  page,
  context,
  baseURL,
}) => {
  // Same real app under an untrusted HTTP origin, without changing server binding.
  await page.route('http://clipboard-preview.invalid/**', async (route) => {
    const url = new URL(route.request().url());
    const response = await route.fetch({
      url: `${baseURL}${url.pathname}${url.search}`,
    });
    await route.fulfill({ response });
  });
  await mockInstallScan(page);
  await page.route('**/api/auth/install-scan/status/', async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 6500));
    await route.fulfill({ json: { status: 'ready' } });
  });
  await page.goto('http://clipboard-preview.invalid/?platform=macos#devices');
  await page.locator('[data-method=script]').click();
  const flow = page.locator('desktop-install-flow[method=script]');
  await flow.getByRole('button', { name: '复制安装命令', exact: true }).click();
  await new Promise((resolve) => setTimeout(resolve, 8000));
  const cdp = await context.newCDPSession(page);
  const result = await cdp.send('Runtime.evaluate', {
    expression: `JSON.stringify({secure:isSecureContext,status:document.querySelector('desktop-install-flow[method=script] [data-flow-copy-status]').textContent})`,
    userGesture: false,
    returnByValue: true,
  });
  const state = JSON.parse(result.result.value);
  expect(state.secure).toBe(false);
  expect(state.status).toContain('当前为 HTTP 页面');
  await expect(
    flow.getByRole('button', { name: '复制命令', exact: true }),
  ).toBeFocused();
  expect(
    await flow
      .locator('[data-flow-dialog-output]')
      .evaluate(
        (field: HTMLTextAreaElement) =>
          field.selectionStart === field.selectionEnd,
      ),
  ).toBe(true);
  await flow.getByRole('button', { name: '复制命令', exact: true }).click();
  await expect(flow.locator('[data-flow-copy-status]')).toHaveText('复制成功');
  await expect(
    flow.getByRole('button', { name: '再次复制', exact: true }),
  ).toBeVisible();
  await flow.getByRole('button', { name: '再次复制', exact: true }).click();
  await expect(flow.locator('[data-flow-copy-status]')).toHaveText(
    state.status,
  );
  await page.goto(baseURL!);
  await context.grantPermissions(['clipboard-read']);
  expect(await page.evaluate(() => navigator.clipboard.readText())).toContain(
    TEST_DEVICE_TOKEN,
  );
});
