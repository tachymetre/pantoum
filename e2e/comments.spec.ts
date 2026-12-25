import { expect, hydrated, logIn, publish, send, signUp, test, unique } from './fixtures';

test.describe('comments', () => {
  test('are written, counted everywhere, and removed', async ({ page }) => {
    await signUp(page, 'Kim Chatty');
    const title = unique('Talk to me');
    await publish(page, title);
    await page.goto(`/?search=${encodeURIComponent(title)}`);
    const count = page.getByRole('article').getByRole('link', { name: /comment/ });
    await expect(count).toHaveText('0 comments');
    await count.click();
    await expect(page).toHaveURL(/\/post\/\d+#comments$/);

    const comments = page.getByRole('region', { name: /comment|Nobody/ });
    await comments.getByLabel('Your comment').fill('I <3 this!\nReally :)');
    await comments.getByRole('button', { name: 'Send' }).click();
    await expect(comments.getByRole('listitem')).toHaveCount(1);
    await expect(comments.getByRole('listitem')).toContainText('Kim Chatty');
    await expect(comments.locator('.body')).toHaveText('I ❤️ this!\nReally 🙂');
    await expect(comments.getByRole('heading')).toHaveText('One comment');

    await page.goBack();
    await expect(count).toHaveText('1 comment');
    await page.goForward();
    await expect(comments.locator('.body')).toBeVisible();
    await page.reload();
    await expect(comments.locator('.body')).toHaveText('I ❤️ this!\nReally 🙂');
    await comments.getByRole('button', { name: 'Remove the comment of Kim Chatty' }).click();
    await expect(comments.getByRole('heading')).toHaveText('Nobody has said anything yet');
  });

  test('bring guests back after logging in', async ({ page }) => {
    await page.goto('/post/45');
    await hydrated(page);
    await page.getByRole('main').getByRole('link', { name: 'Log in' }).click();
    await page.getByLabel('Email address').fill('kate@example.com');
    await page.getByLabel('Password').fill('secret');
    await page.getByRole('button', { name: 'Log in' }).click();
    await expect(page).toHaveURL('/post/45#comments');
    await expect(page.getByLabel('Your comment')).toBeVisible();
  });

  test('can be removed by the author of the story, but not by others', async ({ page }) => {
    await signUp(page, 'The Host');
    const { id } = await publish(page, unique('House rules'));
    await page.context().clearCookies();
    await logIn(page, 'jonas');
    await send(page, 'POST', `posts/${id}/comments`, { body: 'Spam!' });
    await page.context().clearCookies();
    await logIn(page, 'anna');
    await page.goto(`/post/${id}`);
    await expect(page.getByText('Spam!')).toBeVisible();
    await expect(page.getByRole('button', { name: /Remove/ })).toHaveCount(0);
  });
});
