import { choosePlatform } from './install-helpers';
import { devices, test, expect } from '@playwright/test';
import { faqHighlights } from '../../src/content/faqHighlights';

test('new FAQ groups expand with keyboard without the removed search library', async ({
  page,
}) => {
  await page.goto('/#faq');
  const items = page.locator('.faq-highlight-panel details');
  await expect(items).toHaveCount(7);
  for (const [index, item] of faqHighlights.flatMap((g) => g.items).entries()) {
    const entry = items.nth(index);
    await entry.locator('summary').focus();
    await page.keyboard.press('Enter');
    await expect(entry.locator('p')).toBeVisible();
    await expect(entry.locator('p')).toHaveText(item.answer);
    await page.keyboard.press('Enter');
    await expect(entry.locator('p')).not.toBeVisible();
  }
  await expect(
    page.locator('.faq-library, faq-browser, #faq-search'),
  ).toHaveCount(0);
  await expect(page.locator('.pricing-footnote')).toHaveCount(0);
});

test('batch contact opens customer and TCP target highlights repeatedly then clears', async ({
  page,
}) => {
  await page.clock.install();
  await page.goto('/#advanced-plan');
  await page.reload();
  await expect(page.locator('#advanced-plan')).toBeFocused();
  await expect(page.locator('#advanced-plan')).toHaveCSS(
    'outline-style',
    'none',
  );
  await expect(page.locator('.pricing-target-label')).toBeVisible();
  await page.clock.runFor(3601);
  await expect(page.locator('.pricing-target-label')).not.toBeVisible();
  await page.locator('.package-contact').focus();
  await page.locator('.package-contact').click();
  await expect(page.locator('#customer-panel')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.locator('.package-contact')).toBeFocused();
  for (let i = 0; i < 2; i++) {
    await page.locator('#tcp-gift-toggle').click();
    await page.getByRole('link', { name: '高级套餐专享 · 查看套餐' }).click();
    await expect(page.locator('#advanced-plan')).toBeFocused();
    await expect(page.locator('.pricing-target-label')).toBeVisible();
    await expect(page.locator('.pricing-flash-ring')).toBeVisible();
    await expect(page.locator('#tcp-gift-offer')).not.toBeVisible();
    await page.clock.runFor(3601);
    await expect(page.locator('.pricing-target-label')).not.toBeVisible();
  }
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.locator('#tcp-gift-toggle').click();
  await page.getByRole('link', { name: '高级套餐专享 · 查看套餐' }).click();
  expect(
    await page
      .locator('.pricing-flash-ring')
      .evaluate((n) => getComputedStyle(n).animationName),
  ).toBe('none');
});

test('TCP plan link scrolls to the advanced plan and pulses three times', async ({
  page,
}) => {
  await page.goto('/');
  await page.locator('#tcp-gift-toggle').click();
  await page.getByRole('link', { name: '高级套餐专享 · 查看套餐' }).click();
  await expect(page).toHaveURL(/#advanced-plan$/);
  await expect
    .poll(() => page.locator('#pricing').evaluate((n) => n.scrollTop))
    .toBe(0);
  const headingInset = await page
    .locator('#pricing')
    .evaluate(
      (n) =>
        n.querySelector('h2')!.getBoundingClientRect().top -
        n.getBoundingClientRect().top,
    );
  expect(headingInset).toBeGreaterThanOrEqual(56);
  const ring = page.locator('.pricing-flash-ring');
  await expect(ring).toBeVisible();
  const timing = await ring.evaluate((n) => {
    const style = getComputedStyle(n);
    return [
      style.animationDuration,
      style.animationIterationCount,
      style.borderTopColor,
    ];
  });
  expect(timing).toEqual(['1.2s', '3', 'rgb(0, 220, 229)']);
  await expect
    .poll(() =>
      page
        .locator('#advanced-plan')
        .evaluate((n) => n.getBoundingClientRect().top),
    )
    .toBeLessThan(140);
  // Observe real animation frames: each cycle must include both dim and bright states.
  const samples = await ring.evaluate(async (n) => {
    const animation = n.getAnimations()[0];
    const values: { cycle: number; opacity: number }[] = [];
    while (!n.hasAttribute('hidden')) {
      values.push({
        cycle: Math.floor(Number(animation.currentTime) / 1200),
        opacity: Number(getComputedStyle(n).opacity),
      });
      await new Promise((resolve) => setTimeout(resolve, 40));
    }
    return values;
  });
  // The initial smooth scroll can overlap the first cycle; the remaining cycles are fully visible.
  for (const cycle of [1, 2]) {
    const values = samples
      .filter((s) => s.cycle === cycle)
      .map((s) => s.opacity);
    expect(Math.max(...values)).toBeGreaterThan(0.9);
    expect(Math.min(...values)).toBeLessThan(0.1);
  }
  await expect(ring).not.toBeVisible();
  await expect(page.locator('.pricing-target-label')).not.toBeVisible();
});

test('TCP links settle on the plan while an installation scroll is in progress', async ({
  page,
}) => {
  await page.goto('/');
  await page.getByRole('link', { name: 'macOS 安装', exact: true }).click();
  for (const name of ['新功能 TCP 上线', '高级套餐专享 · 查看套餐']) {
    await page.locator('#tcp-gift-toggle').click();
    // Start a competing navigation just before the real link activation.
    await page.getByRole('link', { name, exact: true }).evaluate((link) => {
      document
        .querySelector('#devices')!
        .scrollIntoView({ behavior: 'smooth' });
      (link as HTMLAnchorElement).click();
      return document.querySelector('#advanced-plan')!.getBoundingClientRect()
        .top;
    });
    await expect(page).toHaveURL(/#advanced-plan$/);
    await expect(page.locator('#advanced-plan')).toBeFocused();
    await page.waitForTimeout(1500);
    const settledTop = await page
      .locator('#advanced-plan')
      .evaluate((n) => n.getBoundingClientRect().top);
    expect(settledTop).toBeGreaterThanOrEqual(80);
    expect(settledTop).toBeLessThan(160);
  }
});

test('rapid installation then TCP clicks settle below the header without resetting the selected platform', async ({
  page,
  isMobile,
}) => {
  if (!isMobile) await page.setViewportSize({ width: 2560, height: 1271 });
  for (let attempt = 0; attempt < 3; attempt++) {
    await page.goto('/');
    await page.getByRole('link', { name: 'macOS 安装', exact: true }).click();
    await page.locator('#tcp-gift-toggle').click();
    await page
      .getByRole('link', { name: '新功能 TCP 上线', exact: true })
      .click();
    await page.waitForTimeout(1500);
    const top = await page
      .locator('#advanced-plan')
      .evaluate((n) => n.getBoundingClientRect().top);
    expect(top).toBeGreaterThanOrEqual(80);
    expect(top).toBeLessThan(160);
  }
  await choosePlatform(page, 'terminal-unix');
  await page.locator('#tcp-gift-toggle').click();
  await page
    .getByRole('link', { name: '高级套餐专享 · 查看套餐', exact: true })
    .click();
  await expect(page.locator('[data-platform="terminal-unix"]')).toHaveAttribute(
    'aria-pressed',
    'true',
  );
});

test('TCP navigation visibly scrolls before reaching the plan', async ({
  page,
}) => {
  await page.goto('/');
  await page.locator('#tcp-gift-toggle').click();
  await page
    .getByRole('link', { name: '新功能 TCP 上线', exact: true })
    .click();
  await page.waitForTimeout(100);
  const during = await page
    .locator('#advanced-plan')
    .evaluate((n) => n.getBoundingClientRect().top);
  expect(during).toBeGreaterThan(200);
  await expect
    .poll(() =>
      page
        .locator('#advanced-plan')
        .evaluate((n) =>
          Math.abs(
            n.getBoundingClientRect().top -
              parseFloat(getComputedStyle(n).scrollMarginTop),
          ),
        ),
    )
    .toBeLessThan(2);
});

test('手机套餐每次手势切换一张，保留两侧露边并在首尾放行滚动', async ({
  page,
  isMobile,
}) => {
  test.skip(!isMobile);
  test.slow(); // Exercise separate native touch streams in both directions.
  await page.setViewportSize({ width: 393, height: 852 });
  await page.goto('/#pricing');
  const deck = page.locator('plan-deck');
  const cards = deck.locator('.package-card');
  await expect(deck).toHaveAttribute('data-stacked', '');
  await deck
    .locator('.plan-slot')
    .first()
    .evaluate((slot) =>
      slot.scrollIntoView({ behavior: 'instant', block: 'start' }),
    );
  const client = await page.context().newCDPSession(page);
  async function swipe(
    distance: number,
    steps: number,
    x = 145,
    start = distance > 0 ? 500 : 185,
  ) {
    await client.send('Input.dispatchTouchEvent', {
      type: 'touchStart',
      touchPoints: [{ x, y: start }],
    });
    for (let i = 1; i <= steps; i++)
      await client.send('Input.dispatchTouchEvent', {
        type: 'touchMove',
        touchPoints: [{ x, y: start - (distance * i) / steps }],
      });
    await client.send('Input.dispatchTouchEvent', {
      type: 'touchEnd',
      touchPoints: [],
    });
  }
  async function check(index: number) {
    await expect(cards.nth(index)).toHaveAttribute('data-front', '');
    await deck.evaluate(async (el) => {
      await Promise.allSettled(
        el.getAnimations({ subtree: true }).map((a) => a.finished),
      );
    });
    const boxes = await cards.evaluateAll((nodes) =>
      nodes.map((el) => {
        const rect = el.getBoundingClientRect();
        return {
          left: rect.left,
          right: rect.right,
          opacity: getComputedStyle(el).opacity,
        };
      }),
    );
    for (const [i, box] of boxes.entries()) {
      expect(box.opacity).toBe('1');
      expect(box.left).toBeGreaterThanOrEqual(0);
      expect(box.right).toBeLessThanOrEqual(393);
      if (i < index) expect(boxes[i + 1].left - box.left).toBeGreaterThan(8);
      if (i > index) expect(box.right - boxes[i - 1].right).toBeGreaterThan(8);
    }
  }
  const startY = await page.evaluate(() => scrollY);
  await swipe(9, 3);
  await check(0);
  // Start outside the pricing section, on the fixed header and below the deck.
  const below = 750;
  const header = 35;
  for (const y of [below, header]) {
    expect(
      await page.evaluate(
        (y) => !!document.elementFromPoint(150, y)?.closest('plan-deck'),
        y,
      ),
    ).toBe(false);
  }
  expect(
    await page.evaluate(
      (y) => !!document.elementFromPoint(150, y)?.closest('#pricing'),
      header,
    ),
  ).toBe(false);
  await swipe(570, 18, 150, below);
  await check(1);
  await swipe(-500, 3, 150, header);
  await check(0);
  let current = 0;
  for (const index of [1, 2, 3, 2, 1, 0]) {
    await swipe((index - current) * 275, 4);
    current = index;
    await check(index);
  }
  expect(Math.abs((await page.evaluate(() => scrollY)) - startY)).toBeLessThan(
    4,
  );
  // Let the native fling finish before repositioning the viewport for the return trip.
  const scrollEnded = page.evaluate(
    () =>
      new Promise<void>((resolve) =>
        document.addEventListener('scrollend', () => resolve(), { once: true }),
      ),
  );
  await swipe(-240, 5);
  await scrollEnded;
  await expect
    .poll(() => page.evaluate(() => scrollY))
    .toBeLessThan(startY - 30);
  await deck
    .locator('.plan-slot')
    .first()
    .evaluate((slot) =>
      slot.scrollIntoView({ behavior: 'instant', block: 'start' }),
    );
  for (const index of [1, 2, 3]) {
    await swipe(300, index === 2 ? 22 : 2);
    await check(index);
  }
  const lastY = await page.evaluate(() => scrollY);
  await swipe(300, 4);
  await expect
    .poll(() => page.evaluate(() => scrollY))
    .toBeGreaterThan(lastY + 30);
});

test('手机套餐切换途中两张卡共同可见，松手后自动停靠', async ({
  page,
  isMobile,
}) => {
  test.skip(!isMobile);
  await page.goto('/#pricing');
  const deck = page.locator('plan-deck[data-stacked]');
  const card = deck.locator('.package-card').nth(1);
  await card.scrollIntoViewIfNeeded();
  await expect(card).toBeInViewport();
  const sample = await card.evaluate(async (incoming) => {
    incoming.dispatchEvent(
      new WheelEvent('wheel', { deltaY: 100, bubbles: true, cancelable: true }),
    );
    const animation = incoming.getAnimations()[0];
    if (!animation) throw new Error('缺少进场动画');
    animation.pause();
    const duration = Number(animation.effect!.getTiming().duration);
    animation.currentTime = duration / 2;
    const midway = incoming.getBoundingClientRect();
    animation.play();
    await animation.finished;
    const settled = incoming.getBoundingClientRect();
    return { remaining: (midway.left - settled.left) / settled.width };
  });
  expect(sample.remaining).toBeGreaterThan(0.12);
  expect(sample.remaining).toBeLessThan(0.8);
  await expect(card).toHaveAttribute('data-front', '');
});

test('从套餐区两侧长划进入时，惯性停在首张或末张', async ({
  page,
  isMobile,
}) => {
  test.skip(!isMobile);
  await page.setViewportSize({ width: 393, height: 852 });
  await page.goto('/');
  const deck = page.locator('plan-deck[data-stacked]');
  await expect(deck).toBeAttached();
  const client = await page.context().newCDPSession(page);
  for (const fromAbove of [true, false]) {
    const anchor = await deck.evaluate(
      (el) =>
        scrollY +
        el.getBoundingClientRect().top -
        parseFloat(getComputedStyle(el.firstElementChild!).scrollMarginTop),
    );
    await page.evaluate(
      (y) => scrollTo({ top: y, behavior: 'instant' }),
      anchor + (fromAbove ? -480 : 400),
    );
    const points = fromAbove ? [755, 425, 95] : [95, 425, 755];
    for (const [index, y] of points.entries())
      await client.send('Input.dispatchTouchEvent', {
        type: index ? 'touchMove' : 'touchStart',
        touchPoints: [{ x: 8, y }],
      });
    await client.send('Input.dispatchTouchEvent', {
      type: 'touchEnd',
      touchPoints: [],
    });
    // A transient crossing is insufficient: sample again after the fling.
    await expect
      .poll(() => page.evaluate((y) => Math.abs(scrollY - y), anchor))
      .toBeLessThan(3);
    await page.waitForTimeout(650);
    expect(
      await page.evaluate((y) => Math.abs(scrollY - y), anchor),
    ).toBeLessThan(3);
    await expect(deck.locator('[data-front] h3')).toHaveText(
      fromAbove ? '免费套餐' : '批量套餐',
    );
  }
});

test.describe('iPhone 套餐手势', () => {
  test.use({ userAgent: devices['iPhone 13'].userAgent });
  test('套餐区逐张停靠，前后区域保留原生滚动', async ({ page, isMobile }) => {
    test.skip(!isMobile);
    await page.goto('/');
    const track = page.locator('.plan-track[data-native-stops]');
    await expect(track).toBeAttached();
    const stops = track.locator('[data-plan-stop]');
    const deck = track.locator('plan-deck');
    const client = await page.context().newCDPSession(page);
    for (const top of [135, 360, 950]) {
      await page.evaluate(
        (y) => scrollTo({ top: y, behavior: 'instant' }),
        top,
      );
      await expect.poll(() => page.evaluate(() => scrollY)).toBe(top);
      await page.mouse.wheel(0, 125);
      await expect.poll(() => page.evaluate(() => scrollY)).toBe(top + 125);
      await expect(page.locator('html')).toHaveCSS('scroll-snap-type', 'none');
    }
    await stops.first().evaluate((el) =>
      scrollBy({
        top:
          el.getBoundingClientRect().top -
          parseFloat(getComputedStyle(el).scrollMarginTop) -
          340,
        behavior: 'instant',
      }),
    );
    const current = deck.locator('[data-front] h3');
    await expect(current).toHaveText('免费套餐');
    for (const [index, dir] of [
      [0, 1],
      [1, 1],
      [2, 1],
      [3, 1],
      [2, -1],
      [1, -1],
      [0, -1],
    ]) {
      const y = dir > 0 ? 560 : 90;
      for (const [i, distance] of [0, 90, 300, 460].entries()) {
        await client.send('Input.dispatchTouchEvent', {
          type: i ? 'touchMove' : 'touchStart',
          touchPoints: [{ x: 12, y: y - dir * distance }],
        });
      }
      await client.send('Input.dispatchTouchEvent', {
        type: 'touchEnd',
        touchPoints: [],
      });
      await expect(current).toHaveText(
        ['免费套餐', '标准套餐', '进阶套餐', '批量套餐'][index],
      );
      await expect
        .poll(() =>
          stops
            .nth(index)
            .evaluate((el) =>
              Math.abs(
                el.getBoundingClientRect().top -
                  parseFloat(getComputedStyle(el).scrollMarginTop),
              ),
            ),
        )
        .toBeLessThan(2);
      if (index === 0 && dir === 1) {
        await page.waitForTimeout(550);
        await expect(current).toHaveText('免费套餐');
      }
    }
    // Releasing a parked card to a new outward swipe must allow native scrolling.
    const beforeExit = await page.evaluate(() => scrollY);
    await client.send('Input.dispatchTouchEvent', {
      type: 'touchStart',
      touchPoints: [{ x: 80, y: 100 }],
    });
    await client.send('Input.dispatchTouchEvent', {
      type: 'touchMove',
      touchPoints: [{ x: 80, y: 470 }],
    });
    await client.send('Input.dispatchTouchEvent', {
      type: 'touchEnd',
      touchPoints: [],
    });
    await expect
      .poll(() => page.evaluate(() => scrollY))
      .toBeLessThan(beforeExit - 40);
    expect(
      await page.evaluate(
        () => getComputedStyle(document.documentElement).overflowY,
      ),
    ).not.toBe('hidden');
  });
  test('Safari 接管长划后，同一次惯性只能落在相邻套餐', async ({
    page,
    isMobile,
  }) => {
    test.skip(!isMobile);
    await page.goto('/#pricing');
    const stops = page.locator('[data-native-stops] [data-plan-stop]');
    const current = page.locator('plan-deck [data-front] h3');
    await stops
      .first()
      .evaluate((el) =>
        el.scrollIntoView({ behavior: 'instant', block: 'start' }),
      );
    await expect(current).toHaveText('免费套餐');
    await page.evaluate(() => {
      const touch = new Touch({
        identifier: 1,
        target: document.body,
        clientX: 100,
        clientY: 440,
      });
      document.body.dispatchEvent(
        new TouchEvent('touchstart', { bubbles: true, touches: [touch] }),
      );
      // The compositor takes the pan before JS sees a cancelable touchmove.
      document.body.dispatchEvent(
        new TouchEvent('touchcancel', {
          bubbles: true,
          changedTouches: [touch],
        }),
      );
      // WebKit can report the previous scroll as settled before the fling arrives.
      document.dispatchEvent(new Event('scrollend'));
      window.scrollBy({ top: innerHeight * 2.5, behavior: 'instant' });
    });
    await expect(current).toHaveText('标准套餐');
    // A scrollend notification can precede the final momentum updates.
    await page.evaluate(() => {
      document.body.click();
      document
        .querySelector<HTMLElement>('.plan-slot:last-child button')
        ?.focus({ preventScroll: true });
      document.dispatchEvent(new Event('scrollend'));
      window.scrollBy({ top: innerHeight * 2, behavior: 'instant' });
    });
    await expect(stops.nth(1)).toHaveAttribute('data-snapping', '');
    await expect
      .poll(() =>
        stops
          .nth(1)
          .evaluate((el) =>
            Math.abs(
              el.getBoundingClientRect().top -
                parseFloat(getComputedStyle(el).scrollMarginTop),
            ),
          ),
      )
      .toBeLessThan(2);
    await expect(current).toHaveText('标准套餐');
    // A short final sample can also arrive before the compositor reports travel.
    await page.evaluate(() => {
      const touch = new Touch({
        identifier: 2,
        target: document.body,
        clientX: 80,
        clientY: 350,
      });
      for (const type of ['touchstart', 'touchend'])
        document.body.dispatchEvent(
          new TouchEvent(type, {
            bubbles: true,
            touches: type === 'touchstart' ? [touch] : [],
            changedTouches: [touch],
          }),
        );
      document.dispatchEvent(new Event('scrollend'));
      window.scrollBy({ top: innerHeight * 2, behavior: 'instant' });
    });
    await expect(current).toHaveText('进阶套餐');
  });
});
