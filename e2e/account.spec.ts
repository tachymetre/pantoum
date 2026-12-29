import { expect, hydrated, logIn, signUp, test, unique } from './fixtures';

test.describe('accounts', () => {
  test('welcomes new people', async ({ page }) => {
    await page.goto('/register');
    await page.getByLabel('Name').fill('Ngọc Trần');
    await page.getByLabel('Email address').fill(`${unique('ngoc').replace(' ', '-')}@example.com`);
    await page.getByLabel('Password').fill('một mật khẩu tốt');
    await page.getByRole('button', { name: 'Sign up' }).click();

    await expect(page).toHaveURL('/');
    await page.getByRole('button', { name: 'Menu of Ngọc Trần' }).click();
    await page.getByRole('link', { name: 'My page' }).click();
    await expect(page).toHaveURL(/\/@ngoc-tran(-\d+)?$/);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Ngọc Trần');
    await expect(page.getByText('There is nothing here yet.')).toBeVisible();
  });

  test('explains what is missing, and goes there', async ({ page }) => {
    await page.goto('/register');
    await page.getByRole('button', { name: 'Sign up' }).click();
    await expect(page.getByText('Please tell us your name.')).toBeVisible();
    await expect(page.getByText('Please enter your email address.')).toBeVisible();
    await expect(page.getByText('Please choose a password.')).toBeVisible();
    await expect(page.getByLabel('Name')).toBeFocused();
    await expect(page.getByLabel('Name')).toHaveAccessibleDescription('Please tell us your name.');

    await page.getByLabel('Email address').fill('not an address');
    await page.getByLabel('Password').fill('short');
    await page.getByLabel('Password').blur();
    await expect(page.getByText('This does not look like an email address.')).toBeVisible();
    await expect(page.getByText('Please use at least 8 characters.')).toBeVisible();
  });

  test.describe('with a mistake that only the server knows', () => {
    test.use({ allowedErrors: /status of 422/ });

    test('does not let two people use one address', async ({ page }) => {
      await page.goto('/register');
      await page.getByLabel('Name').fill('Another Sandra');
      await page.getByLabel('Email address').fill('sandra@example.com');
      await page.getByLabel('Password').fill('a good password');
      await page.getByRole('button', { name: 'Sign up' }).click();
      await expect(page.getByText('The email has already been taken.')).toBeVisible();
    });

    test('does not let strangers in', async ({ page }) => {
      await page.goto('/login');
      await page.getByLabel('Email address').fill('sandra@example.com');
      await page.getByLabel('Password').fill('guessed');
      await page.getByRole('button', { name: 'Log in' }).click();
      await expect(page.getByText('These credentials do not match our records.')).toBeVisible();
      await expect(page).toHaveURL('/login');
    });
  });

  test('stays logged in, until logging out', async ({ page }) => {
    await page.goto('/login');
    await page.getByLabel('Email address').fill('kate@example.com');
    await page.getByLabel('Password').fill('secret');
    await page.getByLabel('Password').press('Enter');
    const menu = page.getByRole('button', { name: 'Menu of Kate Hill' });
    await expect(menu).toBeVisible();

    await page.reload();
    await menu.click();
    await page.getByRole('button', { name: 'Log out' }).click();
    await expect(page.getByRole('link', { name: 'Log in' })).toBeVisible();
    await page.reload();
    await expect(page.getByRole('link', { name: 'Log in' })).toBeVisible();
  });

  test('leaves nothing behind for the next visitor', async ({ page }) => {
    await logIn(page);
    await page.goto('/');
    await hydrated(page);
    const fromFriends = page.getByRole('region', { name: 'From your friends' });
    const ownLikes = page.getByRole('article').getByRole('button', { name: 'like', pressed: true });
    await expect(fromFriends).toBeVisible();
    await expect(ownLikes).not.toHaveCount(0);

    await page.getByRole('button', { name: 'Menu of Sandra Dang' }).click();
    await page.getByRole('button', { name: 'Log out' }).click();
    await expect(fromFriends).toBeHidden();
    await expect(ownLikes).toHaveCount(0);
    await expect(page.getByRole('article')).toHaveCount(10);
  });

  test('remembers only those who want it', async ({ page }) => {
    for (const isWanted of [false, true]) {
      await page.goto('/login');
      await page.getByLabel('Email address').fill('kate@example.com');
      await page.getByLabel('Password').fill('secret');
      await page.getByLabel('Remember me on this computer').setChecked(isWanted);
      await page.getByRole('button', { name: 'Log in' }).click();
      const menu = page.getByRole('button', { name: 'Menu of Kate Hill' });
      await expect(menu).toBeVisible();

      // This is what is left when Kate comes back tomorrow.
      await page.context().clearCookies({ name: /session/ });
      await page.reload();
      await expect(menu.or(page.getByRole('link', { name: 'Log in' }))).toBeVisible();
      expect(await menu.isVisible()).toBe(isWanted);
    }
  });

  test('keeps the session out of reach of scripts', async ({ page }) => {
    await logIn(page);
    await page.goto('/');
    const cookies = await page.context().cookies();
    expect(cookies.find(({ name }) => name.includes('session'))).toMatchObject({ httpOnly: true });
    const stored = await page.evaluate(() => Object.keys(localStorage).length);
    expect(stored).toBe(0);
  });

  test('does not ask people who are logged in to log in', async ({ page }) => {
    await signUp(page);
    await page.goto('/login');
    await expect(page).toHaveURL('/');
  });
});
