import { expect, hydrated, publish, send, signUp, test, unique } from './fixtures';

test('authors hear from their readers', async ({ browser, page }) => {
  await signUp(page, 'Curious Author');
  const title = unique('Tell me');
  const { id } = await publish(page, title);

  // Somebody else comes along, in a browser of their own.
  const other = await browser.newContext();
  const reader = await other.newPage();
  await signUp(reader, 'Kind Reader');
  await send(reader, 'PUT', `posts/${id}/like`);
  await send(reader, 'POST', `posts/${id}/comments`, { body: 'I like this a lot' });
  await other.close();

  await page.goto('/');
  await hydrated(page);
  await page.getByRole('button', { name: 'News, 2 of them unread' }).click();
  const news = page.getByRole('group', { name: 'News' });
  await expect(news.getByRole('listitem')).toHaveCount(2);
  await expect(news.getByRole('listitem').last()).toContainText(`Kind Reader likes ${title}`);
  await expect(page.getByRole('button', { name: 'News', exact: true })).toBeVisible();

  await news.getByRole('link', { name: 'I like this a lot' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(title);
  await expect(news).toBeHidden();
  await expect(page.getByText('I like this a lot')).toBeInViewport();

  // It is still old news after a while.
  await page.reload();
  await expect(page.getByRole('button', { name: 'News', exact: true })).toBeVisible();
});
