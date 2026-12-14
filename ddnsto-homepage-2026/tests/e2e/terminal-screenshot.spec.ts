import { test, expect } from '@playwright/test';

test('Linux terminal thumbnails open the matching original and return focus', async ({
  page,
}) => {
  await page.goto('/?platform=linux#devices');
  await page.locator('[data-method=script]').click();
  const flow = page.locator('desktop-install-flow[method=script]');
  await flow.locator('[data-flow-step="1"]').click();
  const shot = flow.locator('terminal-screenshot');
  const link = shot.locator('[data-shot-link]');
  await expect(link).toBeVisible();
  await expect(shot.locator('[data-shot-thumb]')).toHaveJSProperty(
    'naturalWidth',
    1024,
  );
  await link.click();
  await expect(shot.locator('dialog')).toBeVisible();
  await expect(shot.locator('[data-shot-full]')).toHaveAttribute(
    'src',
    /linux-script\.png$/,
  );
  await expect(flow.locator('.flow-dialog')).not.toBeVisible();
  await page.keyboard.press('Escape');
  await expect(shot.locator('dialog')).not.toBeVisible();
  await expect(link).toBeFocused();
  await link.click();
  await shot.getByRole('button', { name: '关闭大图' }).click();
  await expect(link).toBeFocused();
  await page.getByRole('tab', { name: '程序下载', exact: true }).click();
  const manual = page.locator('desktop-install-flow[method=manual]');
  await manual.locator('[data-flow-step="1"]').click();
  await manual.locator('[data-shot-link]').click();
  await expect(manual.locator('[data-shot-full]')).toHaveAttribute(
    'src',
    /linux-manual\.png$/,
  );
  await manual.getByRole('button', { name: '关闭大图' }).click();
  await page.locator('[data-platform=macos]').click();
  await expect(manual.locator('dialog[open]')).toHaveCount(0);
});

test('Windows terminal entry uses its own screenshot', async ({ page }) => {
  await page.goto('/?platform=terminal-windows#devices');
  const shot = page.locator('[data-terminal-screenshot]');
  await expect(shot.locator('[data-shot-thumb]')).toBeVisible();
  await shot.locator('[data-shot-link]').click();
  await expect(shot.locator('[data-shot-full]')).toHaveAttribute(
    'src',
    /windows-script\.png$/,
  );
  await page.keyboard.press('Escape');
  await expect(shot.locator('[data-shot-link]')).toBeFocused();
});

test('macOS illustrations are labelled and match script or manual installation', async ({
  page,
}) => {
  await page.goto('/?platform=macos#devices');
  await page.locator('[data-method=script]').click();
  for (const method of ['script', 'manual']) {
    await page.locator(`[data-method="${method}"]`).click();
    const flow = page.locator(`desktop-install-flow[method="${method}"]`);
    await flow.locator('[data-flow-step="1"]').click();
    const shot = flow.locator('terminal-screenshot');
    await expect(shot.locator('[data-shot-note]')).toContainText('操作示意图');
    await expect(shot.locator('img').first()).toHaveJSProperty(
      'naturalWidth',
      1024,
    );
    await shot.locator('[data-shot-link]').click();
    await expect(shot.locator('dialog')).toBeVisible();
    await expect(shot.locator('[data-shot-full]')).toHaveAttribute(
      'src',
      new RegExp(`macos-${method}\\.svg$`),
    );
    await page.keyboard.press('Escape');
    await expect(shot.locator('[data-shot-link]')).toBeFocused();
  }
});
