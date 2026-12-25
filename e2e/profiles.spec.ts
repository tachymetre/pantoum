import { expect, hydrated, publish, signUp, test, unique } from './fixtures';

test.describe('profiles', () => {
  test('are found by their authors, and by everybody else', async ({ page }) => {
    await page.goto('/post/45');
    await page.getByRole('article').getByRole('link', { name: 'Sandra Dang' }).click();
    await expect(page).toHaveURL('/@sandra-dang');
    await expect(page).toHaveTitle('Sandra Dang · Pantoum');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Sandra Dang');
    for (const card of await page.getByRole('article').all()) {
      await expect(card).toContainText('Sandra Dang');
    }
    await expect(page.getByRole('button', { name: 'Blast it' })).toHaveCount(0);
  });

  test('can blast', async ({ page, isMobile }) => {
    await signUp(page, 'Loud Voice');
    await page.goto('/');
    await page.getByRole('button', { name: 'Menu of Loud Voice' }).click();
    await page.getByRole('link', { name: 'My page' }).click();
    const blast = unique('Listen :D');
    await page.getByLabel('Your blast').fill(blast);
    await page.getByLabel('Your blast').press('Enter');
    const heard = blast.replace(':D', '😄');
    await expect(page.getByText(heard)).toBeVisible();

    // Everybody can hear it now. Phones have no room for that, though.
    if (isMobile) return;
    await page.context().clearCookies();
    await page.goto('/');
    await expect(page.getByRole('region', { name: 'Blasts' }).getByText(heard)).toBeVisible();
  });

  test('look the way their owner wants', async ({ page }) => {
    await signUp(page, 'Plain Jane');
    const title = unique('Mine');
    await publish(page, title);
    await page.goto('/me');
    await hydrated(page);
    await page.getByRole('button', { name: 'Change what it says about me' }).click();
    await page.getByLabel('Name', { exact: true }).fill('Fancy Jane');
    await page.getByLabel('About you').fill('I like\ntwo lines.');
    await page.getByRole('button', { name: 'Choose an emoji' }).click();
    await page.getByRole('searchbox', { name: 'Search for emoji' }).fill('peacock');
    await page.getByRole('button', { name: 'peacock' }).click();
    await page.getByRole('button', { name: 'Look' }).click();
    await page.getByRole('button', { name: 'Terminal' }).click();
    await page.keyboard.press('Escape');
    await expect(page.locator('app-profile-card')).toContainText('Fancy Jane');
    await page.getByRole('button', { name: 'Save my page' }).click();

    await expect(page).toHaveURL(/\/@plain-jane(-\d+)?$/);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Fancy Jane');
    await expect(page.getByRole('button', { name: 'Menu of Fancy Jane' })).toHaveText('🦚');
    await page.reload();
    await expect(page.getByRole('heading', { level: 1 })).toHaveCSS('font-family', /^VT323/);
    await expect(page.locator('.pattern.grid').first()).toBeAttached();
    await expect(page.getByRole('article')).toContainText(title);
  });

  test('come back as they were left', async ({ page }) => {
    await page.goto('/@kate-hill');
    await hydrated(page);
    const card = page.getByRole('article').nth(3);
    await card.scrollIntoViewIfNeeded();
    const title = await card.getByRole('heading').innerText();
    const position = await page.evaluate(() => scrollY);
    await card.getByTestId('post-title').click();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(title);
    await page.goBack();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Kate Hill');
    await expect.poll(() => page.evaluate(() => scrollY)).toBeCloseTo(position, -1);
  });

  test.describe('of nobody', () => {
    test.use({ allowedErrors: /status of 404/ });

    test('do not exist', async ({ page }) => {
      const response = await page.goto('/@nobody-at-all');
      expect(response?.status()).toBe(404);
      await expect(page.getByRole('heading', { level: 1 })).toHaveText('There is nothing here');
    });
  });
});
