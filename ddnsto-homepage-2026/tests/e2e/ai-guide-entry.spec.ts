import { test, expect } from '@playwright/test';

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
  await page.goto('/#devices');
  await page.locator('#method-ai').click();
  const field = page.getByRole('textbox', {
    name: 'AI 安装提示词',
    exact: true,
  });
  const prompt = await field.inputValue();
  expect(prompt).toContain('https://run.ddnsto.com/install.md');
  expect(prompt).not.toContain('/ddnsto-install/agent/');
  await page.locator('[data-copy-id=ai]').click();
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
  await page.locator('[data-copy-id=ai]').click();
  await expect(page.locator('#manual-ai')).toBeFocused();
  await expect(page.locator('#manual-ai')).toHaveValue(prompt);
});
