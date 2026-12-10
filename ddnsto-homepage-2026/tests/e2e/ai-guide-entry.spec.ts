import { test, expect } from '@playwright/test';
import { mockInstallScan, TEST_DEVICE_TOKEN } from './install-helpers';

test('AI guide preview, clipboard and manual fallback use the standard entry', async ({
  page,
}) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: {
        writeText: async (text: string) => {
          (window as any).copiedGuide = text;
        },
      },
    });
  });
  await mockInstallScan(page);
  await page.goto('/#devices');
  await page.locator('#method-ai').click();
  const field = page.getByRole('textbox', {
    name: 'AI 安装提示词',
    exact: true,
  });
  const flow = page.locator('desktop-install-flow[method=ai]');
  await flow.getByRole('button', { name: '复制 AI 安装提示词' }).click();
  await expect(field).toHaveValue(new RegExp(TEST_DEVICE_TOKEN));
  await expect(flow.locator('[data-flow-copy-status]')).toHaveText('复制成功');
  const prompt = await field.inputValue();
  expect(prompt).toContain('https://run.ddnsto.com/install.md');
  expect(prompt).not.toContain('/ddnsto-install/agent/');
  await flow.getByRole('button', { name: '再次复制', exact: true }).click();
  expect(await page.evaluate(() => (window as any).copiedGuide)).toBe(prompt);
  await page.evaluate(() => {
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: {
        writeText: async () => {
          throw new Error('denied');
        },
      },
    });
    document.execCommand = () => false;
  });
  await flow.getByRole('button', { name: '再次复制', exact: true }).click();
  await expect(flow.locator('[data-flow-dialog-output]')).toBeFocused();
  await expect(flow.locator('[data-flow-dialog-output]')).toHaveValue(prompt);
  await expect(flow.locator('[data-flow-copy-status]')).toContainText(
    '手动复制',
  );
});
