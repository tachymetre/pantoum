import type { Page } from '@playwright/test';
import { expect, hydrated, logIn, test } from './fixtures';

/** Turns the wheel, and waits until the page has followed. */
async function scroll(page: Page, distance: number) {
  const position = () => page.evaluate(() => scrollY);
  const goal = (await position()) + distance;
  await page.mouse.wheel(0, distance);
  await expect.poll(position).toBeCloseTo(goal, -1);
}

test.describe('the header', () => {
  test('makes way for the story, and comes back to those who look for it', async ({ page }) => {
    await page.goto('/post/45');
    await hydrated(page);
    const header = page.getByRole('banner');
    await scroll(page, 200);
    await scroll(page, 200);
    await expect(header).not.toBeInViewport();
    await scroll(page, -100);
    await expect(header).toBeInViewport();
  });

  test('stays with those who are using it', async ({ page }) => {
    await page.goto('/post/45');
    await hydrated(page);
    const header = page.getByRole('banner');
    const search = page.getByRole('searchbox');
    await search.click();
    await scroll(page, 200);
    await scroll(page, 200);
    await expect(header).toBeInViewport();
    await search.blur();
    await expect(header).not.toBeInViewport();
  });

  test('has a menu that closes behind the visitor', async ({ page }) => {
    await logIn(page);
    await page.goto('/');
    await hydrated(page);
    await page.getByRole('button', { name: 'Menu of Sandra Dang' }).click();
    const link = page.getByRole('link', { name: 'Stories of my friends' });
    await link.click();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Stories of your friends');
    await expect(link).toBeHidden();
  });
});
