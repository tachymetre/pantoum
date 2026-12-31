import type { Locator } from '@playwright/test';
import { expect, hydrated, signUp, test, unique } from './fixtures';

const SEA = 'server/database/seeders/pictures/sea.webp';

/**
 * Everything that belongs together, in one go. All of it is clicked and typed, and every step needs what the ones before
 * it have left behind. `npm run e2e:show` shows it.
 */
test('two people share a computer for an evening', async ({ page }) => {
  // It is as long as ten others.
  test.slow();

  /** Like a person: a click into the field, and then one key after the other. */
  const type = async (field: Locator, text: string) => {
    await field.click();
    await page.keyboard.type(text);
  };

  const heading = page.getByRole('heading', { level: 1 });
  const search = page.getByRole('searchbox', { name: 'Search Pantoum' });
  const account = page.getByRole('navigation', { name: 'Account' });
  const star = page.getByRole('button', { name: 'like' });
  const comments = page.getByRole('region', { name: /comment|Nobody/ });
  const inStory = (name: string) => page.getByRole('article').getByRole('link', { name });
  const menuOf = (name: string) => account.getByRole('button', { name: `Menu of ${name}` });

  const logIn = async ({ email, password }: { email: string; password: string }) => {
    await account.getByRole('link', { name: 'Log in' }).click();
    await type(page.getByLabel('Email address'), email);
    await type(page.getByLabel('Password'), password);
    await page.getByRole('button', { name: 'Log in' }).click();
    // The menu is there at once, but until then, it is still the one of the page before.
    await expect(page).toHaveURL('/');
  };
  /** Looks at the results before anything else, as people do. */
  const lookFor = async (text: string) => {
    await search.click();
    await page.keyboard.press('ControlOrMeta+a');
    await page.keyboard.type(text);
    await expect(heading).toHaveText(`Stories with “${text}”`);
  };
  const logOut = async (name: string) => {
    await menuOf(name).click();
    await account.getByRole('button', { name: 'Log out' }).click();
    await expect(page).toHaveURL('/');
  };

  // Theo has been here before. Nora has not.
  const theo = await signUp(page, 'Theo Regular');
  await page.context().clearCookies();
  const nora = { email: `nora-${theo.email}`, password: 'a better password' };
  const title = unique('Three hours on the wrong train');

  await test.step('Nora looks for something to read', async () => {
    await page.goto('/');
    await hydrated(page);
    await lookFor('nobody awake');
    await inStory('City lights, and nobody awake').click();
    await expect(heading).toHaveText('City lights, and nobody awake');
  });

  await test.step('She likes it, and needs an account for that', async () => {
    await star.click();
    await page.getByRole('link', { name: 'Create an account' }).click();
    await type(page.getByLabel('Name'), 'Nora Newcomer');
    await type(page.getByLabel('Email address'), nora.email);
    await type(page.getByLabel('Password'), nora.password);
    await page.getByRole('button', { name: 'Sign up' }).click();

    await expect(heading).toHaveText('City lights, and nobody awake');
    await star.click();
    await expect(star).toHaveAttribute('aria-pressed', 'true');
  });

  await test.step('She writes a story of her own', async () => {
    await account.getByRole('link', { name: 'Write a story' }).click();
    await type(page.getByLabel('Title'), title);
    await page.keyboard.press('Enter');
    await page.keyboard.type('I wanted to see the mountains :) and now I am ');
    await page.getByRole('button', { name: 'Bold' }).click();
    await page.keyboard.type('standing');
    await page.getByRole('button', { name: 'Bold' }).click();
    await page.keyboard.type(' at the sea.');
    await page.keyboard.press('Enter');
  });

  await test.step('A picture makes it better', async () => {
    const chooser = page.waitForEvent('filechooser');
    await page.getByRole('button', { name: 'Pictures' }).click();
    await (await chooser).setFiles(SEA);
    await page.getByRole('button', { name: 'Frame' }).click();
    await page.getByRole('button', { name: 'polaroid' }).click();
    await type(page.getByLabel('Caption'), 'Not the mountains');
  });

  await test.step('So does a look, and off it goes', async () => {
    await page.getByRole('button', { name: 'Look', exact: true }).click();
    await page.getByRole('button', { name: 'Notebook' }).click();
    await page.keyboard.press('Escape');
    await type(page.getByLabel('Topics'), 'travel, funny');
    await page.getByRole('button', { name: 'Publish' }).click();

    const story = page.locator('app-story');
    await expect(heading).toHaveText(title);
    await expect(story.locator('p').first()).toHaveText(
      'I wanted to see the mountains 🙂 and now I am standing at the sea.',
    );
    await expect(story.locator('strong')).toHaveText('standing');
    await expect(story.locator('figure')).toHaveClass('picture polaroid');
    await expect(story.locator('figcaption')).toHaveText('Not the mountains');
    await expect(page.locator('.pattern')).toBeAttached();
    await expect(page.getByRole('link', { name: 'funny' })).toBeVisible();
  });

  await test.step('Her page gets a guestbook', async () => {
    await menuOf('Nora Newcomer').click();
    await account.getByRole('link', { name: 'My page' }).click();
    await page.getByRole('link', { name: 'Change' }).click();
    await page.getByRole('button', { name: 'Add a box' }).click();
    await page.getByRole('group', { name: 'Add a box' }).getByText('Guestbook').click();
    await page.getByRole('button', { name: 'Save my page' }).click();
    await expect(page.getByRole('region', { name: 'Guestbook' })).toBeVisible();
    await expect(inStory(title)).toBeVisible();
  });

  await test.step('It is his turn, and her stars are not his', async () => {
    await logOut('Nora Newcomer');
    await logIn(theo);
    await expect(menuOf('Theo Regular')).toBeVisible();
    await lookFor('nobody awake');
    await expect(page.getByRole('article')).toHaveCount(1);
    await expect(star).toHaveAttribute('aria-pressed', 'false');
  });

  await test.step('He finds her story, and has something to say', async () => {
    await lookFor(title);
    await inStory(title).click();
    await expect(heading).toHaveText(title);
    await star.click();
    await expect(star).toHaveText('1 like');
    // It counts at once, but is on its way to the server for a moment.
    await expect(star).toBeEnabled();

    await type(comments.getByLabel('Your comment'), 'Best mistake of the year! <3');
    await comments.getByRole('button', { name: 'Send' }).click();
    await expect(comments.getByRole('listitem')).toContainText('Best mistake of the year! ❤️');
    await expect(comments.getByRole('heading')).toHaveText('One comment');
  });

  await test.step('He signs her guestbook, as friends do', async () => {
    await page.getByRole('button', { name: 'Add as friend' }).click();
    await expect(page.getByRole('button', { name: 'Your friend' })).toBeEnabled();
    await inStory('Nora Newcomer').click();
    const guestbook = page.getByRole('region', { name: 'Guestbook' });
    await type(guestbook.getByLabel('Your message'), 'Theo was here :D');
    await guestbook.getByRole('button', { name: 'Send' }).click();
    await expect(guestbook.getByRole('listitem')).toContainText('Theo was here 😄');
  });

  await test.step('From now on, her stories come first', async () => {
    await page.getByRole('link', { name: 'Pantoum' }).first().click();
    const fromFriends = page.getByRole('region', { name: 'From your friends' });
    await expect(fromFriends.getByTestId('post-title')).toHaveText([title]);
    await fromFriends.getByRole('link', { name: 'Show all of them' }).click();
    await expect(heading).toHaveText('Stories of your friends');
    await logOut('Theo Regular');
    await expect(fromFriends).toHaveCount(0);
  });

  await test.step('Nora is back, and there is news', async () => {
    await logIn(nora);
    await account.getByRole('button', { name: 'News, 4 of them unread' }).click();
    await expect(account.getByRole('group', { name: 'News' }).getByRole('listitem')).toContainText([
      'Theo Regular has written in your guestbook',
      'Theo Regular has added you as a friend',
      `Theo Regular has commented on ${title}`,
      `Theo Regular likes ${title}`,
    ]);
  });

  await test.step('She has an answer', async () => {
    await account.getByRole('link', { name: 'Best mistake of the year!' }).click();
    await expect(heading).toHaveText(title);
    await type(comments.getByLabel('Your comment'), 'Next time, I will read the signs.');
    await comments.getByRole('button', { name: 'Send' }).click();
    await expect(comments.getByRole('listitem')).toHaveCount(2);
    await expect(comments.getByRole('heading')).toHaveText('2 comments');
  });
});
