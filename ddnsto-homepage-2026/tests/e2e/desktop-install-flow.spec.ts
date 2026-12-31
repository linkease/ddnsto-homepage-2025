import { test, expect } from '@playwright/test';
import { wgetCommand, downloadCommand } from '../../src/content/installMethods';
import {
  choosePlatform,
  authenticatedCommand,
  mockInstallScan,
  TEST_DEVICE_TOKEN,
} from './install-helpers';

test('desktop installation order, script steps and authenticated AI copy', async ({
  page,
}) => {
  const calls = await mockInstallScan(page);
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'clipboard', {
      value: {
        writeText: async (value: string) => {
          (window as any).copied = value;
        },
      },
      configurable: true,
    });
  });
  await page.goto('/?platform=macos#devices');
  await page.locator('[data-method=script]').click();
  const platforms = page
    .locator('[data-platform]')
    .filter({ hasText: /^(Windows|Mac OS|Linux|Docker)/ });
  await expect(platforms).toHaveText([
    'Windows✓',
    'Mac OS✓',
    'Linux✓',
    'Docker✓',
  ]);
  await expect(
    page.locator('[data-method]:visible [data-method-label]'),
  ).toHaveText(['软件安装', '一键脚本', 'AI 帮我装']);
  const flow = page.locator('desktop-install-flow[method=script]');
  await expect(flow.locator('[data-flow-command-preview]')).toBeVisible();
  await expect(flow.locator('[data-flow-command-preview]')).toContainText(
    "--token '扫码后自动填入'",
  );
  expect(calls).toHaveLength(0);
  await flow.getByRole('button', { name: '复制安装命令', exact: true }).click();
  await expect(flow.locator('[data-flow-copy-status]')).toHaveText('复制成功');
  await expect(flow.locator('[data-flow-dialog-output]')).toHaveValue(
    new RegExp(TEST_DEVICE_TOKEN),
  );
  expect(await page.evaluate(() => (window as any).copied)).toContain(
    TEST_DEVICE_TOKEN,
  );
  const fieldBox = await flow
    .locator('[data-flow-dialog-output]')
    .boundingBox();
  const buttonBox = await flow
    .locator('[data-flow-ready] button')
    .boundingBox();
  expect(
    buttonBox!.y - (fieldBox!.y + fieldBox!.height),
  ).toBeGreaterThanOrEqual(12);
  await flow.getByRole('button', { name: '关闭扫码弹窗' }).click();
  await expect(flow.locator('[data-flow-panel="0"]')).toBeVisible();
  await expect(flow.locator('[data-flow-acquire]')).toBeHidden();
  await expect(flow.locator('[data-flow-output]')).toBeVisible();
  for (const index of [1, 2]) {
    await flow.locator(`[data-flow-step="${index}"]`).click();
    await expect(flow.locator('[data-flow-output]')).toBeHidden();
  }
  await flow.locator('[data-flow-step="0"]').click();
  await flow.locator('[data-flow-inline] button[data-flow-copy]').click();
  const feedback = flow.locator(
    '[data-flow-inline] .method-actions [role=status]',
  );
  await expect(feedback).toHaveText('复制成功');
  await expect(feedback).toBeEmpty();
  await page.evaluate(() => {
    navigator.clipboard.writeText = async () => {
      throw Error('denied');
    };
    document.execCommand = () => false;
  });
  await flow.getByRole('button', { name: '复制安装命令', exact: true }).click();
  await expect(feedback).toContainText('手动复制');
  await expect(flow.locator('[data-flow-output]')).toBeFocused();
  expect(
    await flow
      .locator('[data-flow-output]')
      .evaluate(
        (field: HTMLTextAreaElement) =>
          field.selectionEnd - field.selectionStart === field.value.length,
      ),
  ).toBe(true);
  await expect(feedback).not.toHaveAttribute('data-copied');
  expect(calls.filter((c) => c === 'start')).toHaveLength(1);
  await page.locator('[data-method=software]').click();
  await expect(flow.locator('[data-flow-output]')).toHaveValue('');
  await page.getByRole('tab', { name: 'AI 帮我装', exact: true }).click();
  const ai = page.locator('desktop-install-flow[method=ai]');
  await ai.getByRole('button', { name: '扫码填入令牌并复制' }).click();
  await expect(ai.locator('[data-flow-output]')).toHaveValue(
    new RegExp(TEST_DEVICE_TOKEN),
  );
  await expect(ai.locator('[data-flow-output]')).not.toHaveValue(/"token"/);
  await ai.getByRole('button', { name: '关闭扫码弹窗' }).click();
  await choosePlatform(page, 'linux');
  await expect(ai.locator('[data-flow-output]')).toHaveValue('');
  await expect(page.locator('[data-method-panel=software]')).toBeVisible();
  await expect(
    page.locator('[data-flow-video], [data-platform-video]'),
  ).toHaveCount(0);
});

test('copy denial remains truthful and cancelling QR discards late responses', async ({
  page,
}) => {
  await mockInstallScan(page);
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'clipboard', {
      value: {
        writeText: async () => {
          throw Error('denied');
        },
      },
      configurable: true,
    });
    document.execCommand = () => false;
  });
  await page.goto('/?platform=linux#devices');
  await page.locator('[data-method=script]').click();
  const flow = page.locator('desktop-install-flow[method=script]');
  await flow.getByRole('button', { name: '复制安装命令', exact: true }).click();
  await expect(flow.locator('[data-flow-copy-status]')).toContainText(
    '浏览器未允许自动复制',
  );
  await expect(flow.locator('[data-flow-panel="0"]')).toBeVisible();
  await flow.getByRole('button', { name: '关闭扫码弹窗' }).click();
  await choosePlatform(page, 'macos');
  await page.locator('[data-method=script]').click();
  await page.route('**/api/auth/install-scan/status/', (route) =>
    route.fulfill({ json: { status: 'pending' } }),
  );
  await flow.getByRole('button', { name: '复制安装命令', exact: true }).click();
  await expect(flow.locator('[data-flow-qr]')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(flow.locator('.flow-dialog')).not.toBeVisible();
  await expect(flow.locator('[data-flow-output]')).toHaveValue('');
});

test('扫码弹窗可见地淡出，关闭后可重新打开并继续扫码', async ({ page }) => {
  const calls = await mockInstallScan(page, { emptyPoll: true });
  await page.goto('/?platform=macos#devices');
  // Some browsers remove a closed native dialog from the top layer immediately.
  await page.addStyleTag({
    content:
      '.flow-dialog, .flow-dialog::backdrop { transition-behavior: normal !important }',
  });
  await page.locator('[data-method=script]').click();
  const flow = page.locator('desktop-install-flow[method=script]');
  const opener = flow.getByRole('button', {
    name: '复制安装命令',
    exact: true,
  });
  const dialog = flow.locator('dialog.flow-dialog');
  const qr = dialog.locator('[data-flow-qr]');
  await opener.click();
  await expect(qr).toBeVisible();
  await expect(dialog.locator('[data-flow-auth-status]')).toContainText(
    '未注册账号将自动注册',
  );
  await expect(dialog).toHaveCSS('opacity', '1');
  await page.keyboard.press('Escape');
  await expect(opener).toBeFocused();
  await page.keyboard.press('Enter');
  await expect
    .poll(() => calls.filter((call) => call === 'start').length)
    .toBe(2);
  await expect(dialog).toHaveCSS('opacity', '1');
  await expect(qr).toBeVisible();
  const [sawFade] = await Promise.all([
    dialog.evaluate(
      (element) =>
        new Promise<boolean>((resolve) => {
          const box = element as HTMLDialogElement;
          const sample = () => {
            if (!box.open) return resolve(false);
            const opacity = Number(getComputedStyle(box).opacity);
            if (opacity > 0 && opacity < 1) return resolve(true);
            requestAnimationFrame(sample);
          };
          box.addEventListener('click', () => requestAnimationFrame(sample), {
            once: true,
          });
        }),
    ),
    dialog.getByRole('button', { name: '关闭扫码弹窗' }).click(),
  ]);
  expect(sawFade).toBe(true);
  await expect(dialog).toBeHidden();
  await expect(qr).not.toHaveAttribute('src');
});

test('terminal examples start flush left and macOS download cards share a row', async ({
  page,
}) => {
  await page.goto('/?platform=macos#devices');
  await page.locator('[data-method=script]').click();
  const script = page.locator('desktop-install-flow[method=script]');
  await script.locator('[data-flow-step="1"]').click();
  await expect(script.locator('[data-flow-example]')).toHaveText(
    '$ 粘贴刚才复制的安装命令\n↵ 按回车',
  );
  expect(await script.locator('[data-flow-example]').textContent()).toBe(
    '$ 粘贴刚才复制的安装命令\n↵ 按回车',
  );
  await page.locator('[data-method=software]').click();
  const cards = page.locator('[data-guide=macos] [data-gui-download]');
  await expect(cards).toHaveCount(2);
  const first = await cards.nth(0).boundingBox();
  const second = await cards.nth(1).boundingBox();
  expect(Math.abs(first!.y - second!.y)).toBeLessThan(1);
  expect(second!.x).toBeGreaterThan(first!.x + first!.width);
});

test('设备脚本切换下载方式共用本次扫码，清除后可再次获取', async ({ page }) => {
  const calls = await mockInstallScan(page);
  await page.goto('/?platform=synology#devices');
  await page.locator('[data-method=script]').click();
  const flow = page.locator('desktop-install-flow[method=script]');
  await flow.getByRole('button', { name: '复制安装命令', exact: true }).click();
  await expect(flow.locator('[data-flow-dialog-output]')).toHaveValue(
    new RegExp(TEST_DEVICE_TOKEN),
  );
  await flow.getByRole('button', { name: '关闭扫码弹窗' }).click();
  for (const [variant, template] of [
    ['wget', wgetCommand],
    ['download', downloadCommand],
  ]) {
    await flow.getByLabel('下载方式').selectOption(variant);
    await expect(flow.locator('[data-flow-output]')).toHaveValue(
      authenticatedCommand(template),
    );
    await flow
      .getByRole('button', { name: '复制安装命令', exact: true })
      .click();
    await expect(flow.locator('[data-flow-status]')).toHaveText('复制成功');
  }
  expect(calls.filter((action) => action === 'start')).toHaveLength(1);
  await flow.getByRole('button', { name: '清除本页令牌' }).click();
  await expect(flow.locator('[data-flow-output]')).toHaveValue('');
  await expect(flow.locator('[data-flow-acquire] button')).toBeFocused();
});
