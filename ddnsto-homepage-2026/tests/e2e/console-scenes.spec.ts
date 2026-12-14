import { test, expect } from '@playwright/test';

test('console step shows discovery and domain scenes without the removed copy', async ({
  page,
}) => {
  await page.goto('/?platform=macos#devices');
  await page.locator('[data-method=script]').click();
  for (const method of ['script', 'manual']) {
    await page.locator(`[data-method="${method}"]`).click();
    const flow = page.locator(`desktop-install-flow[method="${method}"]`);
    await flow.locator('[data-flow-step="2"]').click();
    const panel = flow.locator('[data-flow-panel="2"]');
    await expect(
      panel.getByText('找到刚安装的设备，添加第一个域名'),
    ).toHaveCount(0);
    await expect(
      panel.getByText('请使用刚才扫码的微信账号登录控制台。'),
    ).toHaveCount(0);
    await expect(
      panel.getByRole('link', { name: '前往控制台，添加域名' }),
    ).toBeVisible();
    for (const scene of ['discover', 'domain']) {
      const link = panel.locator(`[data-console-scene="${scene}"]`);
      await expect(link.locator('img')).toHaveJSProperty('naturalWidth', 1440);
      await link.click();
      const dialog = panel.getByRole('dialog', { name: '控制台操作大图' });
      await expect(dialog).toBeVisible();
      await expect(dialog.locator('img')).toHaveAttribute(
        'src',
        (await link.getAttribute('href'))!,
      );
      await page.keyboard.press('Escape');
      await expect(dialog).not.toBeVisible();
      await expect(link).toBeFocused();
    }
  }
});
