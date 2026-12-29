import { expect, type Page } from '@playwright/test';
export const TEST_DEVICE_TOKEN = 'device-token-fixture';
export const authenticatedCommand = (template: string) =>
  template.replaceAll("'token'", "'" + TEST_DEVICE_TOKEN + "'");
export async function platformControl(page: Page, id: string) {
  await page.locator('installation-guide:defined').waitFor();
  const picker = page.getByRole('button', { name: /^选择安装设备/ });
  return (await picker.isVisible())
    ? picker
    : page.locator(`[data-platform="${id}"]`);
}
export async function choosePlatform(page: Page, id: string) {
  const control = await platformControl(page, id);
  if ((await control.getAttribute('aria-expanded')) === 'false')
    await control.click();
  await page.locator(`[data-platform="${id}"]`).click();
}
export async function mockInstallScan(
  page: Page,
  options: {
    missingToken?: boolean;
    emptyPoll?: boolean;
    failPoll?: boolean;
    failQr?: boolean;
  } = {},
) {
  const calls: string[] = [];
  const proofs = new Map<string, string>();
  let sequence = 0;
  await page.route('**/api/auth/install-scan/**', async (route) => {
    const action = new URL(route.request().url()).pathname
      .split('/')
      .filter(Boolean)
      .pop()!;
    calls.push(action);
    expect(route.request().headers()['cookie']).toBeUndefined();
    const data = route.request().postDataJSON();
    expect(data.proof).toMatch(/^[a-f0-9]{64}$/);
    let result: unknown = {};
    let status = 200;
    if (action === 'start') {
      const id = (++sequence).toString(16).padStart(32, '0');
      proofs.set(id, data.proof);
      status = options.failQr ? 502 : 200;
      result = { id, image: 'https://example.invalid/scan-fixture' };
    } else {
      expect(proofs.get(data.id)).toBe(data.proof);
      if (action === 'status') {
        status = options.failPoll ? 502 : 200;
        result = { status: options.emptyPoll ? 'pending' : 'ready' };
      } else if (action === 'redeem') {
        result = [
          { id: 1, token: options.missingToken ? '' : TEST_DEVICE_TOKEN },
        ];
      } else if (action !== 'cancel') throw new Error('Unexpected endpoint');
    }
    await route.fulfill({ status, json: result });
  });
  return calls;
}
export async function prepareAuthenticatedCommand(page: Page) {
  await mockInstallScan(page);

  await page
    .getByRole('button', { name: '扫码获取安装命令', exact: true })
    .click();
  await expect(page.locator('[data-scan-state=ready]')).toBeVisible();
}
