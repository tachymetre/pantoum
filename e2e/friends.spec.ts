import type { Page } from '@playwright/test';
import { expect, holdBack, hydrated, logIn, publish, send, signUp, test, unique } from './fixtures';

/** The address of the page of whoever is logged in. */
async function myPage(page: Page): Promise<string> {
  const response = await page.request.get('/api/v1/session');
  const { user } = (await response.json()) as { user: { handle: string } };
  return `/@${user.handle}`;
}

test.describe('friends', () => {
  test('come first on the home page', async ({ page, browser, baseURL }) => {
    const context = await browser.newContext({ baseURL: baseURL ?? '' });
    const author = await context.newPage();
    await signUp(author, 'Wilma Writer');
    const [older, newer] = [unique('Older'), unique('Newer')];
    await publish(author, older);
    await publish(author, newer);
    const address = await myPage(author);

    await signUp(page, 'Rita Reader');
    await page.goto(address);
    await hydrated(page);
    await page.getByRole('button', { name: 'Add as friend' }).click();
    await expect(page.getByRole('button', { name: 'Your friend' })).toBeEnabled();

    // Others have published something since then, but that does not matter.
    await publish(page, unique('My own'));
    await page.getByRole('link', { name: 'Pantoum' }).first().click();
    const section = page.getByRole('region', { name: 'From your friends' });
    await expect(section.getByTestId('post-title')).toHaveText([newer, older]);
    await expect(page.getByTestId('post-title').first()).toHaveText(newer);
    await expect(page.getByRole('link', { name: newer })).toHaveCount(1);

    await section.getByRole('link', { name: 'Show all of them' }).click();
    await expect(page).toHaveURL('/?from=friends');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Stories of your friends');
    await expect(page.getByTestId('post-title')).toHaveText([newer, older]);
    // The server makes the same page.
    await page.reload();
    await expect(page.getByTestId('post-title')).toHaveText([newer, older]);

    // From a story, it takes one click to go separate ways.
    await page.getByRole('link', { name: older }).click();
    await page.getByRole('button', { name: 'Your friend' }).click();
    await expect(page.getByRole('button', { name: 'Add as friend' })).toBeEnabled();
    await page.goto('/?from=friends');
    await expect(page.getByText('add them as a friend')).toBeVisible();
    await page.goto('/');
    await expect(section).toHaveCount(0);
    await context.close();
  });

  test('hear about it, and can return the favour', async ({ page, browser, baseURL }) => {
    await signUp(page, 'Fred First');
    const address = await myPage(page);
    const context = await browser.newContext({ baseURL: baseURL ?? '' });
    const other = await context.newPage();
    await signUp(other, 'Stella Second');
    await send(other, 'PUT', `friends/${address.slice(2)}`);

    await page.goto('/');
    await hydrated(page);
    await page.getByRole('button', { name: 'News, 1 of them unread' }).click();
    await page.getByRole('link', { name: 'Stella Second has added you as a friend' }).click();
    await expect(page).toHaveURL(await myPage(other));
    await page.getByRole('button', { name: 'Add as friend' }).click();
    await expect(page.getByRole('button', { name: 'Your friend' })).toBeEnabled();
    await page.reload();
    await expect(page.getByRole('button', { name: 'Your friend' })).toBeVisible();
    await context.close();
  });

  test('do not come back with an answer from before', async ({ page, browser, baseURL }) => {
    const context = await browser.newContext({ baseURL: baseURL ?? '' });
    const author = await context.newPage();
    await signUp(author, 'Wilma Writer');
    const [older, newer] = [unique('Older'), unique('Newer')];
    const { id } = await publish(author, older);
    const { id: next } = await publish(author, newer);
    const address = await myPage(author);
    await context.close();

    await signUp(page, 'Rita Reader');
    await send(page, 'PUT', `friends/${address.slice(2)}`);
    await page.goto(`/post/${id}`);
    await hydrated(page);
    // The mouse passes the next story, so it is loaded early.
    const link = page.getByRole('link', { name: newer });
    const release = await holdBack(page, `**/api/v1/posts/${next}`, () => link.hover());
    await page.getByRole('button', { name: 'Your friend' }).click();
    await expect(page.getByRole('button', { name: 'Add as friend' })).toBeEnabled();

    await release();
    // The mouse would pass other stories there, and what they say is new.
    await link.press('Enter');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(newer);
    await expect(page.getByRole('button', { name: 'Add as friend' })).toBeVisible();
  });

  test('have a box, if somebody wants to show them', async ({ page, browser, baseURL }) => {
    await signUp(page, 'Polly Popular');
    for (const name of ['sandra-dang', 'kate-hill']) await send(page, 'PUT', `friends/${name}`);
    const address = await myPage(page);
    const context = await browser.newContext({ baseURL: baseURL ?? '' });
    const visitor = await context.newPage();
    await visitor.goto(address);
    await expect(visitor.getByRole('heading', { level: 1 })).toHaveText('Polly Popular');
    await expect(visitor.getByText('Kate Hill')).toHaveCount(0);

    await page.goto('/me');
    await hydrated(page);
    await page.getByRole('button', { name: 'Add a box' }).click();
    await page
      .getByRole('group', { name: 'Add a box' })
      .getByText('Friends', { exact: true })
      .click();
    await page.getByLabel('Title').fill('My people');
    await page.getByRole('button', { name: 'Save my page' }).click();
    await expect(page).toHaveURL(address);

    await visitor.reload();
    const box = visitor.getByRole('region', { name: 'My people' });
    // The latest one comes first.
    await expect(box.getByRole('link')).toHaveText([/Kate Hill/, /Sandra Dang/]);
    await box.getByRole('link', { name: 'Kate Hill' }).click();
    await expect(visitor).toHaveURL('/@kate-hill');
    await context.close();
  });

  test('are only for people who are logged in', async ({ page }) => {
    await page.goto('/?from=friends');
    await expect(page).toHaveURL('/login?next=%2F%3Ffrom%3Dfriends');

    await page.goto('/@carla-alonso');
    await hydrated(page);
    await page.getByRole('button', { name: 'Add as friend' }).click();
    await expect(page).toHaveURL('/login?next=%2F@carla-alonso');
    await page.getByLabel('Email address').fill('sandra@example.com');
    await page.getByLabel('Password').fill('secret');
    await page.getByRole('button', { name: 'Log in' }).click();
    await expect(page).toHaveURL('/@carla-alonso');
    await expect(page.getByRole('button', { name: 'Your friend' })).toBeVisible();
  });

  test('are one click away from everywhere', async ({ page }) => {
    await logIn(page);
    await page.goto('/post/45');
    await hydrated(page);
    await page.getByRole('button', { name: 'Menu of Sandra Dang' }).click();
    await page.getByRole('link', { name: 'Stories of my friends' }).click();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Stories of your friends');
    for (const name of await page.getByRole('article').locator('app-byline a').allTextContents()) {
      expect(['Anna Jansen', 'Jonas Berg', 'Carla Alonso']).toContain(name);
    }
  });
});
