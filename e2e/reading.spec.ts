import {
  expect,
  holdBack,
  hydrated,
  logIn,
  publish,
  scrollToMiddleOf,
  signUp,
  test,
  unique,
} from './fixtures';

test.describe('reading', () => {
  test('shows the latest stories, and more of them while scrolling', async ({ page }) => {
    await page.goto('/');
    const cards = page.getByRole('article');
    await expect(cards).toHaveCount(10);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('The latest stories');

    await cards.last().scrollIntoViewIfNeeded();
    await expect.poll(() => cards.count()).toBeGreaterThan(10);

    const titles = await page.getByTestId('post-title').allTextContents();
    expect(new Set(titles).size, 'no story comes twice').toBe(titles.length);
  });

  test('asks the server for nothing that came with the page', async ({ page }) => {
    const calls: string[] = [];
    page.on('request', (request) => {
      if (request.url().includes('/api/')) calls.push(request.url());
    });
    await page.goto('/post/1');
    await hydrated(page);
    await page.waitForLoadState('networkidle');
    expect(calls).toEqual([]);
  });

  test('opens a story, and comes back to where the visitor was', async ({ page }) => {
    await page.goto('/');
    await hydrated(page);
    const cards = page.getByRole('article');
    await cards.nth(9).scrollIntoViewIfNeeded();
    await expect.poll(() => cards.count()).toBeGreaterThan(10);

    const card = cards.nth(12);
    await card.scrollIntoViewIfNeeded();
    const title = await card.getByRole('heading').innerText();
    const position = await page.evaluate(() => scrollY);
    await card.getByRole('link', { name: title }).click();

    await expect(page).toHaveURL(/\/post\/\d+$/);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(title);
    await expect(page).toHaveTitle(`${title} · Pantoum`);
    expect(await page.evaluate(() => scrollY)).toBe(0);

    await page.goBack();
    await expect(cards.nth(12).getByRole('heading')).toHaveText(title);
    await expect.poll(() => page.evaluate(() => scrollY)).toBeCloseTo(position, -1);
  });

  test('leads from story to story of the same author', async ({ page }) => {
    await signUp(page);
    const [first, second, third] = [unique('First'), unique('Second'), unique('Third')];
    await publish(page, first);
    const { id } = await publish(page, second);
    await publish(page, third);

    await page.goto(`/post/${id}`);
    const heading = page.getByRole('heading', { level: 1 });
    await page.getByRole('link', { name: `Older ${first}` }).click();
    await expect(heading).toHaveText(first);
    await expect(page.getByRole('link', { name: 'Older' })).toHaveCount(0);

    await page.getByRole('link', { name: `Newer ${second}` }).click();
    await page.getByRole('link', { name: `Newer ${third}` }).click();
    await expect(heading).toHaveText(third);
    await expect(page.getByRole('link', { name: 'Newer' })).toHaveCount(0);
  });

  test('finds stories while the visitor is typing', async ({ page }) => {
    await signUp(page);
    const word = unique('Zanzibar').replaceAll(' ', '');
    await publish(page, `A week in ${word}`);

    await page.goto('/');
    await hydrated(page);
    await page.getByRole('searchbox').pressSequentially(word, { delay: 20 });
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(`Stories with “${word}”`);
    await expect(page.getByRole('article')).toHaveCount(1);
    await expect(page).toHaveURL(`/?search=${word}`);

    // One search is one step back.
    await page.goBack();
    await expect(page).toHaveURL('/');
    await expect(page.getByRole('searchbox')).toHaveValue('');
    await expect(page.getByRole('article')).toHaveCount(10);
  });

  test('lets visitors open a story the moment they have found it', async ({ page }) => {
    await signUp(page);
    const word = unique('Timbuktu').replaceAll(' ', '');
    const title = `A night in ${word}`;
    await publish(page, title);
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await page.goto('/');
    await hydrated(page);
    // Pages fade into each other, and cannot be clicked in the meantime. Here, there is no way to miss that.
    await page.addStyleTag({ content: '::view-transition-group(*) { animation-duration: 5s; }' });
    const animations = () => page.evaluate(() => document.getAnimations().length);

    const search = page.getByRole('searchbox');
    const heading = page.getByRole('heading', { level: 1 });
    /** People do not wait until a link is ready for them, so this does not either. */
    const open = async () => {
      await expect(heading).toHaveText(`Stories with “${word}”`);
      const { x, y } = await scrollToMiddleOf(page.getByRole('link', { name: title }));
      await page.mouse.click(x, y);
      await expect(heading).toHaveText(title);
    };

    await search.pressSequentially(word, { delay: 20 });
    await open();
    await expect.poll(animations, 'stories still fade in').toBeGreaterThan(0);

    // The page of a story has a search, too.
    await search.fill(word);
    await search.press('Enter');
    await open();
  });

  test('says so when there is nothing to find', async ({ page }) => {
    await page.goto('/?search=supercalifragilistic');
    await expect(page.getByText('There is nothing here yet.')).toBeVisible();
    await page.getByRole('link', { name: 'Show all stories' }).click();
    await expect(page.getByRole('article')).toHaveCount(10);
  });

  test('narrows the stories down to a topic or an author', async ({ page }) => {
    await page.goto('/');
    const topics = page.getByRole('navigation', { name: 'Topics' });
    await topics.getByRole('link', { name: 'travel' }).click();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Stories about travel');
    await expect(topics.getByRole('link', { name: 'travel' })).toHaveAttribute(
      'aria-current',
      'page',
    );
    for (const card of await page.getByRole('article').all()) {
      await expect(card.getByRole('list', { name: 'Topics' })).toContainText('travel');
    }

    const author = page.getByRole('article').first().getByRole('link').nth(1);
    const name = await author.innerText();
    await author.click();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(name);
  });

  test('works without JavaScript', async ({ browser, baseURL }) => {
    const context = await browser.newContext({ baseURL, javaScriptEnabled: false });
    const page = await context.newPage();
    await page.goto('/');
    await expect(page.getByRole('article')).toHaveCount(10);
    const last = await page.getByTestId('post-title').last().innerText();

    await page.getByRole('link', { name: 'Load more' }).click();
    await expect(page.getByRole('article')).toHaveCount(10);
    await expect(page.getByTestId('post-title').filter({ hasText: last })).toHaveCount(0);

    await page.getByRole('searchbox').fill('umbrella');
    await page.getByRole('searchbox').press('Enter');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Stories with “umbrella”');

    await page.getByTestId('post-title').first().click();
    await expect(page).toHaveURL(/\/post\/\d+$/);
    await expect(page.locator('app-story')).toContainText('umbrella');
    await context.close();
  });
});

test.describe('liking', () => {
  test.use({ allowedErrors: /status of 500/ });

  test('counts at once, everywhere, and for good', async ({ page }) => {
    await signUp(page);
    const title = unique('Like me');
    await publish(page, title);
    await page.goto(`/?search=${encodeURIComponent(title)}`);

    const star = page.getByRole('article').getByRole('button', { name: 'like' });
    await expect(star).toHaveText('0 likes');
    await star.click();
    await expect(star).toHaveText('1 like');
    await expect(star).toHaveAttribute('aria-pressed', 'true');

    await page.getByRole('link', { name: title }).click();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(title);
    await expect(star).toHaveText('1 like');
    await star.click();
    await expect(star).toHaveText('0 likes');

    await page.goBack();
    await expect(star).toHaveText('0 likes');
    await star.click();
    await expect(star).toHaveText('1 like');
    // It counts at once, but is on its way to the server for a moment.
    await expect(star).toBeEnabled();
    await page.reload();
    await expect(star).toHaveText('1 like');
  });

  test('is not undone by an answer from before', async ({ page }) => {
    await signUp(page);
    const title = unique('Like me soon');
    const { id } = await publish(page, title);
    await page.goto(`/?search=${encodeURIComponent(title)}`);
    await hydrated(page);

    // On its way to the star, the mouse passes the title, and the story is loaded early.
    const link = page.getByRole('link', { name: title });
    const release = await holdBack(page, `**/api/v1/posts/${id}`, () => link.hover());
    const star = page.getByRole('article').getByRole('button', { name: 'like' });
    await star.click();
    await expect(star).toHaveText('1 like');
    await expect(star).toBeEnabled();

    await release();
    await link.click();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(title);
    await expect(star).toHaveText('1 like');
    await expect(star).toHaveAttribute('aria-pressed', 'true');
  });

  test('asks guests to log in, and brings them back', async ({ page }) => {
    await page.goto('/post/1');
    await page.getByRole('button', { name: 'like' }).click();
    await expect(page).toHaveURL('/login?next=%2Fpost%2F1');
    await page.getByLabel('Email address').fill('jonas@example.com');
    await page.getByLabel('Password').fill('secret');
    await page.getByRole('button', { name: 'Log in' }).click();
    await expect(page).toHaveURL('/post/1');
    await expect(page.getByRole('button', { name: 'Menu of Jonas Berg' })).toBeVisible();
  });

  test('takes the star back when the server refuses', async ({ page }) => {
    await logIn(page);
    await page.goto('/post/2');
    const star = page.getByRole('button', { name: 'like' });
    const before = await star.innerText();
    await page.route('**/like', (route) => route.fulfill({ status: 500, json: {} }));
    await star.click();
    await expect(page.getByRole('status')).toHaveText('Something went wrong. Please try again.');
    await expect(star).toHaveText(before);
  });
});
