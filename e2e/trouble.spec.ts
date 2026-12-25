import { OFFLINE_URL } from '../playwright.config';
import { expect, hydrated, logIn, test } from './fixtures';

test.describe('when something goes wrong', () => {
  test.use({ allowedErrors: /status of (404|419|502|503)|could not be loaded/ });

  test('says that a story does not exist', async ({ page }) => {
    const response = await page.goto('/post/999999');
    expect(response?.status()).toBe(404);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('There is nothing here');
    await expect(page).toHaveURL('/post/999999');
    await page.getByRole('link', { name: 'Go to the latest stories' }).click();
    await expect(page.getByRole('article')).toHaveCount(10);
  });

  test('says that a page does not exist', async ({ page }) => {
    const response = await page.goto('/no/such/page');
    expect(response?.status()).toBe(404);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('There is nothing here');
  });

  test('gets a page from the server when the app cannot load it', async ({ page }) => {
    await page.goto('/');
    await hydrated(page);
    await page.route('**/api/v1/posts/*', (route) => route.fulfill({ status: 502, json: {} }));
    const link = page.getByTestId('post-title').first();
    const title = await link.innerText();
    await link.click();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(title);
    await expect(page).toHaveURL(/\/post\/\d+$/);
  });

  test('admits it when the API is down', async ({ page }) => {
    const response = await page.goto(OFFLINE_URL);
    expect(response?.status()).toBe(503);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('This did not work');
    await expect(page).toHaveURL(OFFLINE_URL);
  });

  test('offers to try again when more stories could not be loaded', async ({ page }) => {
    await page.route('**/api/v1/posts?*', (route) => route.fulfill({ status: 502, json: {} }));
    await page.goto('/');
    await page.getByRole('article').last().scrollIntoViewIfNeeded();
    await expect(page.getByText('That did not work.')).toBeVisible();
    await page.unroute('**/api/v1/posts?*');
    await page.getByRole('button', { name: 'Try again' }).click();
    await expect.poll(() => page.getByRole('article').count()).toBeGreaterThan(10);
  });

  test('gets a new token when the old one has expired', async ({ page }) => {
    await logIn(page);
    await page.goto('/post/3');
    await hydrated(page);
    let refused = 0;
    await page.route('**/like', async (route) => {
      if (refused++ === 0) await route.fulfill({ status: 419, json: {} });
      else await route.continue();
    });
    const star = page.getByRole('button', { name: 'like' });
    const isLiked = (await star.getAttribute('aria-pressed')) === 'true';
    const answer = page.waitForResponse(
      (response) => response.url().endsWith('/like') && response.ok(),
    );
    await star.click();
    await answer;
    await expect(star).toHaveAttribute('aria-pressed', String(!isLiked));
  });
});
