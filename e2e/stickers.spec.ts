import type { Locator, Page } from '@playwright/test';
import { expect, loseMouse, signUp, test, unique } from './fixtures';

async function open(page: Page) {
  await signUp(page);
  await page.goto('/write');
  await page.getByRole('textbox', { name: 'Story' }).click();
  await page.keyboard.type('one');
  await page.keyboard.press('Enter');
  await page.keyboard.type('two');
  await page.keyboard.press('Enter');
  await page.keyboard.type('three');
  await page.getByRole('button', { name: 'Stickers' }).click();
  await page.getByRole('searchbox', { name: 'Search for emoji' }).fill('unicorn');
  await page.getByRole('button', { name: 'unicorn' }).click();
  const sticker = page.getByRole('button', { name: '🦄 sticker' });
  await expect(sticker).toBeVisible();
  return sticker;
}

async function middleOf(element: Locator) {
  const box = await element.boundingBox();
  if (!box) throw new Error('This is not there.');
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
}

async function publish(page: Page) {
  await page.getByLabel('Title').fill(unique('Stickers'));
  await page.getByRole('button', { name: 'Publish' }).click();
  await expect(page).toHaveURL(/\/post\/\d+$/);
  return page.locator('app-story');
}

test.describe('stickers', () => {
  test('stick where they were dropped, also for readers', async ({ page }) => {
    const sticker = await open(page);
    const second = page.getByText('two', { exact: true });
    const [from, to] = [await middleOf(sticker), await middleOf(second)];
    await page.mouse.move(from.x, from.y);
    await page.mouse.down();
    await page.mouse.move(to.x - 60, to.y + 3, { steps: 6 });
    await page.mouse.up();
    const text = await second.boundingBox();
    const before = await middleOf(sticker);
    expect(before.x).toBeCloseTo(to.x - 60, -1);

    const story = await publish(page);
    // It belongs to the second paragraph now.
    const published = story.locator('p').nth(1).locator('.sticker');
    await expect(published).toHaveText('🦄');
    const [place, there] = [
      await middleOf(published),
      await story.locator('p').nth(1).boundingBox(),
    ];
    expect(place.x - (there?.x ?? 0)).toBeCloseTo(before.x - (text?.x ?? 0), -1);
    expect(place.y - (there?.y ?? 0)).toBeCloseTo(before.y - (text?.y ?? 0), -1);
  });

  test('go back if another window comes to the front', async ({ page }) => {
    const sticker = await open(page);
    const { x, y } = await middleOf(sticker);
    const place = async () => (await middleOf(sticker)).x;
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x - 60, y, { steps: 4 });
    await expect.poll(place).toBeCloseTo(x - 60, -1);
    await loseMouse(sticker);
    await page.mouse.move(0, 0);
    await page.mouse.up();
    await expect.poll(place).toBeCloseTo(x, -1);

    // The mouse only passes by.
    await page.mouse.move(x, y);
    await page.mouse.move(x - 60, y, { steps: 4 });
    expect(await place()).toBeCloseTo(x, -1);
  });

  test('can be moved, turned and removed without a mouse', async ({ page }) => {
    const sticker = await open(page);
    await sticker.focus();
    const start = await middleOf(sticker);
    for (let i = 0; i < 3; i++) await page.keyboard.press('ArrowLeft');
    await expect.poll(async () => (await middleOf(sticker)).x).toBeLessThan(start.x - 15);
    await page.keyboard.press('+');
    await page.keyboard.press('.');
    await expect(sticker).toHaveCSS('rotate', '-5deg');
    await expect(sticker).toHaveAttribute('style', /--size: 80/);

    // Up to the paragraph above, and the keyboard is still on the sticker.
    for (let i = 0; i < 7; i++) await page.keyboard.press('ArrowUp');
    await expect(sticker).toBeFocused();
    await expect(sticker).toHaveAttribute('data-id', /^[01]\/0$/);
    await page.keyboard.press('Delete');
    await expect(sticker).toHaveCount(0);
  });

  test('can be pulled larger', async ({ page }) => {
    const sticker = await open(page);
    await sticker.click();
    const grip = page.locator('app-sticker-layer .grip');
    const { x, y } = await middleOf(grip);
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + 30, y - 30, { steps: 4 });
    await page.mouse.up();
    const size = async () =>
      Number(/--size: ([\d.]+)/.exec((await sticker.getAttribute('style')) ?? '')?.[1]);
    await expect.poll(size).toBeGreaterThan(80);
    await page.keyboard.press('Control+z');
    await expect.poll(size).toBe(72);
  });
});
