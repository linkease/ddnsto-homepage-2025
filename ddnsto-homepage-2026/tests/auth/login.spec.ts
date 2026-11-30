import { test, expect, type Page } from '@playwright/test';
import { mockInstallScan as mock } from '../e2e/install-helpers';
const deviceToken = 'device-token-fixture';
async function start(page: Page) {
  await page.goto('/__install-auth/');
  await page.getByRole('button', { name: '开始扫码 / 刷新二维码' }).click();
}

test('fresh authorization redeems a device token without storing credentials', async ({
  page,
}) => {
  const calls = await mock(page);
  await start(page);
  await expect(page.locator('#status')).toHaveAttribute(
    'data-phase',
    'authenticated',
  );
  expect(calls.indexOf('redeem')).toBeGreaterThan(calls.indexOf('status'));
  const exposed = await page.evaluate(() =>
    JSON.stringify({
      html: document.documentElement.outerHTML,
      url: location.href,
      local: { ...localStorage },
      session: { ...sessionStorage },
    }),
  );
  expect(exposed).not.toContain(deviceToken);
  await page.getByRole('button', { name: '取消并清除本页令牌' }).click();
  await expect(page.locator('#status')).toHaveAttribute(
    'data-phase',
    'cancelled',
  );
});

test('missing token cannot become ready', async ({ page }) => {
  await mock(page, { missingToken: true });
  await start(page);
  await expect(page.locator('#status')).toHaveAttribute('data-phase', 'error');
  await expect(page.locator('#status')).toContainText('未取得设备令牌');
});

test('lost redemption response retries the same operation and proof', async ({
  page,
}) => {
  await mock(page);
  let attempts = 0;
  const bodies: string[] = [];
  await page.route('**/api/auth/install-scan/redeem/', async (route) => {
    bodies.push(route.request().postData()!);
    if (++attempts === 1) await route.abort();
    else await route.fulfill({ json: [{ id: 1, token: deviceToken }] });
  });
  await start(page);
  await expect(page.locator('#status')).toHaveAttribute(
    'data-phase',
    'authenticated',
  );
  expect(attempts).toBe(2);
  expect(bodies[0]).toBe(bodies[1]);
});

test('expiry and status failure do not retrieve a token', async ({ page }) => {
  const calls = await mock(page);
  await page.route('**/api/auth/install-scan/status/', (route) =>
    route.fulfill({ status: 410, json: {} }),
  );
  await start(page);
  await expect(page.locator('#status')).toHaveAttribute(
    'data-phase',
    'expired',
  );
  expect(calls).not.toContain('redeem');
  await page.unrouteAll();
  await mock(page, { failPoll: true });
  await page.getByRole('button', { name: '开始扫码 / 刷新二维码' }).click();
  await expect(page.locator('#status')).toHaveAttribute('data-phase', 'error');
});

test('cancel discards late results and refresh allocates another grant', async ({
  page,
}) => {
  const calls = await mock(page);
  let polls = 0;
  await page.route('**/api/auth/install-scan/status/', async (route) => {
    polls++;
    await new Promise((resolve) => setTimeout(resolve, 800));
    await route.fulfill({ json: { status: 'ready' } }).catch(() => {});
  });
  await start(page);
  await expect.poll(() => polls).toBe(1);
  await page.getByRole('button', { name: '取消并清除本页令牌' }).click();
  await page.waitForTimeout(1000);
  await expect(page.locator('#status')).toHaveAttribute(
    'data-phase',
    'cancelled',
  );
  await expect(page.locator('#qr')).toBeHidden();
  await page.getByRole('button', { name: '开始扫码 / 刷新二维码' }).click();
  await expect(page.locator('#status')).toHaveAttribute(
    'data-phase',
    'authenticated',
  );
  expect(calls.filter((action) => action === 'start')).toHaveLength(2);
  await expect
    .poll(() => calls.filter((action) => action === 'cancel').length)
    .toBe(2);
});

test('development proxy rejects unrelated and cross-origin operations', async ({
  request,
}) => {
  expect((await request.get('/api/devices/')).status()).toBe(404);
  expect(
    (
      await request.post('/api/auth/install-scan/start/', {
        headers: {
          Origin: 'https://untrusted.invalid',
          'X-Install-Request': '1',
        },
      })
    ).status(),
  ).toBe(403);
  expect((await request.post('/api/profile/')).status()).toBe(404);
  expect((await request.post('/__install-auth-api/create')).status()).toBe(404);
});
