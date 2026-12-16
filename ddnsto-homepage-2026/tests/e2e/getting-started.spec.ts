import { test, expect } from '@playwright/test';
test('官网移除入门入口，教程直达仍可阅读并返回首页', async ({
  page,
  isMobile,
}) => {
  await page.goto('/');
  if (isMobile)
    await page.getByRole('button', { name: '切换导航菜单' }).click();
  const nav = page.getByRole('navigation', {
    name: isMobile ? '手机导航' : '主要导航',
  });
  await expect(page.locator('a[href="/guide/"]')).toHaveCount(0);
  await page.goto('/guide/');
  await expect(page).toHaveURL(/\/guide\/$/);
  await expect(page.locator('main h1')).toContainText('家里的网页');
  await page
    .getByRole('button', { name: '带 /web/ 的页面', exact: true })
    .click();
  await expect(page.locator('#example-result')).toContainText('/web/');
  await expect(page.locator('#example-result')).toContainText('访问路径');
  await page.goto('/guide/#first');
  await page.reload();
  await expect(page.locator('#first h2')).toBeVisible();
  if (isMobile)
    await page.getByRole('button', { name: '切换导航菜单' }).click();
  await nav.getByRole('link', { name: '设备', exact: true }).click();
  await expect(page).toHaveURL(/\/#devices$/);
  await expect(page.locator('a[href="/guide/"]')).toHaveCount(0);
  await page.goto('/docs/');
  await expect(page.locator('a[href="/guide/"]')).toHaveCount(0);
});
test('禁用脚本仍可阅读教程及路径示例', async ({ browser, baseURL }) => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  const page = await context.newPage();
  await page.goto(baseURL + '/guide/');
  await expect(page.locator('#first')).toContainText('访问路径');
  await expect(
    page.locator('#practice noscript dd').filter({ hasText: /^\/web\/$/ }),
  ).toBeVisible();
  await expect(page.locator('main h1')).toContainText('家里的网页');
  await context.close();
});
