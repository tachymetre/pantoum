import { expect, logIn, publish, signUp, story, test, unique } from './fixtures';

test.describe('writing', () => {
  test('sends guests to the login page first', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('link', { name: 'Write a story' }).click();
    await expect(page).toHaveURL('/login?next=%2Fwrite');
  });

  test('publishes, changes and deletes a story', async ({ page }) => {
    await signUp(page);
    const title = unique('Hello');
    await page.goto('/write');
    await page.getByLabel('Title').fill(title);
    await page.getByLabel('Title').press('Enter');
    await page.keyboard.type('First paragraph.');
    await page.keyboard.press('Enter');
    await page.keyboard.type('Second paragraph.');
    await page.getByLabel('Topics').fill('travel, Đà Nẵng');
    await page.getByRole('button', { name: 'Publish' }).click();

    await expect(page).toHaveURL(/\/post\/\d+$/);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(title);
    await expect(page.getByText('Second paragraph.')).toBeVisible();
    await expect(page.getByRole('link', { name: 'Đà Nẵng' })).toBeVisible();

    await page.getByRole('link', { name: 'Edit' }).click();
    await expect(page.getByLabel('Title')).toHaveValue(title);
    await expect(page.getByLabel('Topics')).toHaveValue('travel, Đà Nẵng');
    await page.getByLabel('Title').fill(`${title}, again`);
    await page.getByRole('button', { name: 'Save the changes' }).click();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(`${title}, again`);

    await page.getByRole('button', { name: 'Delete' }).click();
    await page.getByRole('button', { name: 'Keep it' }).click();
    await expect(page.getByRole('dialog')).toBeHidden();
    await page.getByRole('button', { name: 'Delete' }).click();
    await page.getByRole('button', { name: 'Delete it' }).click();
    await expect(page).toHaveURL('/');
    await expect(page.getByRole('status')).toHaveText('Your story is deleted.');
    await expect(page.getByRole('link', { name: title })).toHaveCount(0);
  });

  test('does not publish an empty story', async ({ page }) => {
    await signUp(page);
    await page.goto('/write');
    await page.getByRole('button', { name: 'Publish' }).click();
    await expect(page.getByText('Your story needs a title.')).toBeVisible();
    await expect(page.getByLabel('Title')).toBeFocused();
  });

  test('shows a new story at the top of the list', async ({ page }) => {
    await signUp(page);
    await page.goto('/');
    await expect(page.getByRole('article')).toHaveCount(10);
    await page.getByRole('link', { name: 'Write a story' }).first().click();
    const title = unique('Breaking news');
    await page.getByLabel('Title').fill(title);
    await page.getByLabel('Title').press('Enter');
    await page.keyboard.type('Read all about it.');
    await page.getByRole('button', { name: 'Publish' }).click();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(title);
    await page.getByRole('link', { name: 'Pantoum' }).click();
    await expect(page.getByRole('article').filter({ hasText: title })).toBeVisible();
  });

  test('leaves the stories of other people alone', async ({ page }) => {
    await signUp(page);
    const { id } = await publish(page, unique('Mine'));
    await page.context().clearCookies();
    await logIn(page);
    await page.goto(`/post/${id}`);
    await expect(page.getByRole('link', { name: 'Edit' })).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Delete' })).toHaveCount(0);
  });

  test('shows text as text', async ({ page }) => {
    await signUp(page);
    const nasty = `<img src=x onerror="document.title='hacked'"><script>document.title='hacked'</script>`;
    const { id } = await publish(page, unique('Nasty'), story(nasty));
    await page.goto(`/post/${id}`);
    await expect(page.getByText(nasty)).toBeVisible();
    await expect(page).toHaveTitle(/^Nasty/);
  });
});
