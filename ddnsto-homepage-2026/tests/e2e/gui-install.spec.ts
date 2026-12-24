import { test, expect } from '@playwright/test';

for (const platform of ['windows', 'macos', 'linux']) {
  test(`${platform} defaults to GUI installation and offers correct packages`, async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.goto(`/?platform=${platform}#devices`);
    await expect(page.locator('[data-method=software]')).toHaveAttribute(
      'aria-selected',
      'true',
    );
    const panel = page.locator(`[data-guide=${platform}]`);
    await expect(panel).toBeVisible();
    await expect(panel).toContainText('DDNSTO 图形客户端');
    const packages = panel.locator('a[data-gui-download]');
    await expect(packages).toHaveCount(platform === 'linux' ? 4 : 2);
    for (const arch of ['amd64', 'arm64']) {
      if (platform === 'linux')
        await panel.locator(`details[data-gui-arch=${arch}] summary`).click();
      for (const format of platform === 'linux'
        ? ['deb', 'rpm']
        : [platform === 'windows' ? 'exe' : 'dmg']) {
        const url = `https://run.ddnsto.com/download/gui/${platform}/${arch}/${format}`;
        const link = panel.locator(`a[href="${url}"]`);
        await expect(link).toBeVisible();
        // Verify a real user activation reaches the fixed endpoint without fetching an installer in CI.
        await page
          .context()
          .route(url, (route) =>
            route.fulfill({ contentType: 'text/html', body: 'download entry' }),
          );
        const popup = page.waitForEvent('popup');
        await link.click();
        const opened = await popup;
        await expect(opened).toHaveURL(url);
        await opened.close();
      }
    }
    await expect(panel).not.toContainText('绿色程序');
    await panel.locator('[data-install-step="1"]').click();
    await expect(panel.locator('[data-step-panel="1"]')).toContainText('扫码');
    await panel.locator('[data-install-step="2"]').click();
    await expect(panel.locator('[data-step-panel="2"]')).toContainText(
      '添加访问域名',
    );
    const consoleButton = panel.getByRole('link', { name: '打开控制台' });
    await expect(consoleButton).toHaveCSS('color', 'rgb(6, 16, 21)');
    await expect(consoleButton).toHaveCSS(
      'background-color',
      'rgb(0, 240, 255)',
    );
    await consoleButton.hover();
    await expect(consoleButton).toHaveCSS('color', 'rgb(6, 16, 21)');
    await consoleButton.focus();
    await expect(consoleButton).toHaveCSS('color', 'rgb(6, 16, 21)');
    await expect(consoleButton).toHaveAttribute(
      'href',
      /^https:\/\/web\.ddnsto\.com\/app\//,
    );
    await page.locator('[data-method=ai]').click();
    await expect(page.locator('desktop-install-flow[method=ai]')).toBeVisible();
    if (platform !== 'windows') {
      await page.locator('[data-method=script]').click();
      await expect(page.locator('[data-method=script] small')).toBeHidden();
      await expect(
        page.locator('desktop-install-flow[method=script]'),
      ).toBeVisible();
    }
    await page.locator('[data-method=software]').click();
    await expect(panel).toBeVisible();
    expect(errors).toEqual([]);
  });
}
