import { AxeBuilder } from '@axe-core/playwright';
import type { Page } from '@playwright/test';
import { expect, hydrated, logIn, test } from './fixtures';

async function expectNoViolations(page: Page) {
  const { violations } = await new AxeBuilder({ page }).analyze();
  expect(violations.map(({ id, nodes }) => ({ id, nodes: nodes.map(({ html }) => html) }))).toEqual(
    [],
  );
}

const PAGES = {
  'the list of stories': '/',
  'a story': '/post/5',
  'the login page': '/login',
  'the registration page': '/register',
  'an empty search': '/?search=supercalifragilistic',
};

for (const colorScheme of ['light', 'dark'] as const) {
  test.describe(`in ${colorScheme} mode`, () => {
    test.use({ colorScheme });

    for (const [name, path] of Object.entries(PAGES)) {
      test(`${name} is accessible`, async ({ page }) => {
        await page.goto(path);
        await expectNoViolations(page);
      });
    }

    test('the editor is accessible', async ({ page }) => {
      await logIn(page);
      await page.goto('/write');
      await expectNoViolations(page);
      await page.getByRole('button', { name: 'Publish' }).click();
      await expectNoViolations(page);
    });

    test('the user menu is accessible', async ({ page }) => {
      await logIn(page);
      await page.goto('/');
      await page.getByRole('button', { name: 'Menu of Sandra Dang' }).click();
      await expect(page.getByRole('button', { name: 'Log out' })).toBeVisible();
      await expectNoViolations(page);
    });
  });
}

test('the keyboard is enough', async ({ page, isMobile }) => {
  test.skip(isMobile, 'Phones have no keyboard.');
  await logIn(page);
  await page.goto('/');
  await hydrated(page);
  await page.keyboard.press('Tab');
  await expect(page.getByRole('link', { name: 'Skip to the content' })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('main')).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(page.getByTestId('post-title').first()).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/\/post\/\d+$/);

  const menu = page.getByRole('button', { name: 'Menu of Sandra Dang' });
  await menu.focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('button', { name: 'Log out' })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('button', { name: 'Log out' })).toBeHidden();
  await expect(menu).toBeFocused();
});
