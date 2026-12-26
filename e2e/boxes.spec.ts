import type { Page } from '@playwright/test';
import { expect, hydrated, logIn, publish, signUp, test, unique } from './fixtures';

/** The page of somebody new, on the workbench. */
async function openWorkbench(page: Page, name: string) {
  await signUp(page, name);
  await page.goto('/me');
  await hydrated(page);
  const column = (which: 'Main' | 'Side') =>
    page.getByRole('group', { name: `${which} column` }).locator('.handle');
  const handle = (box: string) => page.getByRole('button', { name: `Move ${box}`, exact: true });
  const add = async (kind: string) => {
    await page.getByRole('button', { name: 'Add a box' }).click();
    await page.getByRole('group', { name: 'Add a box' }).getByText(kind, { exact: true }).click();
  };
  const done = () => page.getByRole('button', { name: 'Done' }).click();
  const save = async () => {
    await page.getByRole('button', { name: 'Save my page' }).click();
    await expect(page.getByText('Your page is saved.')).toBeVisible();
    await expect(page).toHaveURL(/\/@/);
  };
  return { side: column('Side'), main: column('Main'), handle, add, done, save };
}

/** What visitors see, from top to bottom. */
const sections = (page: Page) =>
  page.locator('app-box > section').evaluateAll((all) => all.map((one) => one.ariaLabel));

test.describe('boxes', () => {
  test('move with the mouse', async ({ page, isMobile }) => {
    test.skip(isMobile, 'Phones have no mouse.');
    const { side, main, handle, add, done, save } = await openWorkbench(page, 'Mia Mover');
    await add('Guestbook');
    await add('Note');
    await expect(page.getByLabel('Text')).toBeFocused();
    await page.keyboard.type('Hello world :)');
    await done();
    await expect(side).toHaveText(['Hello world 🙂', 'Guestbook']);

    // From the narrow column to the end of the wide one
    await handle('Hello world 🙂').hover();
    await page.mouse.down();
    const stories = await handle('Stories').boundingBox();
    if (!stories) throw new Error('There are no stories.');
    await page.mouse.move(stories.x + 100, stories.y + 20, { steps: 5 });
    await expect(page.locator('.ghost')).toContainText('Hello world');
    await page.mouse.move(stories.x + 100, stories.y + 200, { steps: 5 });
    await page.mouse.up();
    await expect(main).toHaveText(['Stories', 'Hello world 🙂']);
    await expect(side).toHaveText(['Guestbook']);
    await expect(
      page.getByText('Hello world 🙂: number 2 of 2 in the main column.'),
    ).toBeAttached();
    // Dragging is not a click.
    await expect(page.getByRole('button', { name: 'Move up' })).toBeHidden();

    await page.keyboard.press('Control+z');
    await expect(side).toHaveText(['Hello world 🙂', 'Guestbook']);
    await page.keyboard.press('Control+Shift+z');
    await expect(main).toHaveText(['Stories', 'Hello world 🙂']);

    await save();
    await expect(page).toHaveURL(/\/@mia-mover/);
    expect(await sections(page)).toEqual(['Guestbook', 'Stories', 'Note']);
    const guestbook = await page.getByRole('region', { name: 'Guestbook' }).boundingBox();
    const note = await page.getByRole('region', { name: 'Note' }).boundingBox();
    expect(guestbook?.x).toBeLessThan(note?.x ?? 0);
  });

  test('move with a finger', async ({ page, isMobile }) => {
    test.skip(!isMobile, 'Only phones have a touch screen.');
    const { side, main, handle, add, done } = await openWorkbench(page, 'Fiona Finger');
    await add('Note');
    await page.getByLabel('Text').fill('Catch me');
    await done();
    await expect(side).toHaveText(['Catch me']);

    const from = await handle('Catch me').boundingBox();
    const to = await handle('Stories').boundingBox();
    if (!from || !to) throw new Error('There should be two boxes.');
    const touch = await page.context().newCDPSession(page);
    const point = (type: 'touchStart' | 'touchMove' | 'touchEnd', x = 0, y = 0) =>
      touch.send('Input.dispatchTouchEvent', {
        type,
        touchPoints: type === 'touchEnd' ? [] : [{ x: from.x + x, y: from.y + y }],
      });
    const swipe = async (x: number, distance: number) => {
      await point('touchStart', x, 20);
      for (let step = 1; step <= 8; step++) await point('touchMove', x, 20 + (distance * step) / 8);
    };

    // On the name, a finger only scrolls.
    await swipe(120, -60);
    await expect(page.locator('.ghost')).toHaveCount(0);
    await point('touchEnd');
    await page.evaluate(() => {
      scrollTo(0, 0);
    });
    await expect(side).toHaveText(['Catch me']);

    await swipe(15, to.y + 90 - from.y);
    await expect(page.locator('.ghost')).toBeVisible();
    await point('touchEnd');
    await expect(main).toHaveText(['Stories', 'Catch me']);
    await expect(side).toHaveCount(0);
    await expect(page.getByText('There is room for more boxes.')).toBeVisible();
  });

  test('move with the keyboard, or with a menu', async ({ page }) => {
    const { side, main, handle, add, done } = await openWorkbench(page, 'Kay Board');
    for (const text of ['One', 'Two']) {
      await add('Note');
      await page.getByLabel('Text').fill(text);
      await done();
    }
    await expect(side).toHaveText(['Two', 'One']);
    await handle('Two').focus();
    await page.keyboard.press('ArrowDown');
    await expect(side).toHaveText(['One', 'Two']);
    await expect(handle('Two')).toBeFocused();
    await page.keyboard.press('ArrowRight');
    await expect(main).toHaveText(['Stories', 'Two']);
    await expect(handle('Two')).toBeFocused();

    await page.keyboard.press('Enter');
    await page.getByRole('button', { name: 'Move up' }).click();
    await expect(main).toHaveText(['Two', 'Stories']);
    await expect(handle('Two')).toBeFocused();
    await handle('One').click();
    await page.getByRole('button', { name: 'To the main column' }).click();
    await expect(main).toHaveText(['One', 'Two', 'Stories']);

    await page.getByRole('button', { name: 'Remove Two' }).click();
    await expect(main).toHaveText(['One', 'Stories']);
    await expect(handle('Stories')).toBeFocused();
    await page.getByRole('button', { name: 'Undo' }).click();
    await expect(main).toHaveText(['One', 'Two', 'Stories']);
  });

  test('hold whatever their owner likes', async ({ page }) => {
    const { add, done, save } = await openWorkbench(page, 'Hal Holder');
    await add('List');
    await page.getByLabel('Title').fill('Films');
    await page.getByLabel('One thing in each line').fill('Up\nAmélie https://example.com/amelie');
    await page.getByRole('button', { name: 'Choose a sign' }).click();
    await page.getByRole('searchbox', { name: 'Search for emoji' }).fill('popcorn');
    await page.getByRole('button', { name: 'popcorn' }).click();
    await done();

    await add('Photos');
    const pictures = ['cat', 'sea'].map((name) => `server/database/seeders/pictures/${name}.webp`);
    await page.getByLabel('Photos', { exact: true }).setInputFiles(pictures);
    await expect(page.getByRole('button', { name: /^Remove photo/ })).toHaveCount(2);
    await done();
    await save();

    // This time, everything comes from the server.
    await page.reload();
    expect(await sections(page)).toEqual(['Photos', 'Films', 'Stories']);
    const films = page.getByRole('region', { name: 'Films' });
    await expect(films.getByRole('listitem')).toHaveText([/🍿\s*Up/, /🍿\s*Amélie/]);
    await expect(films.getByRole('link', { name: 'Amélie' })).toHaveAttribute(
      'href',
      'https://example.com/amelie',
    );
    await hydrated(page);

    await page.getByRole('button', { name: 'Show photo 2 of 2' }).click();
    const large = page.getByRole('dialog').getByRole('img');
    await expect(large).toHaveAccessibleName('Photo 2 of 2');
    await page.keyboard.press('ArrowRight');
    await expect(large).toHaveAccessibleName('Photo 1 of 2');
    await page.keyboard.press('ArrowLeft');
    await expect(large).toHaveAccessibleName('Photo 2 of 2');
    await page.keyboard.press('Escape');
    await expect(large).toBeHidden();
    await expect(page.getByRole('button', { name: 'Show photo 2 of 2' })).toBeFocused();
  });

  test('play music, but only if somebody wants to hear it', async ({ page }) => {
    const asked: string[] = [];
    await page.route(/youtube-nocookie\.com/, (route) => {
      asked.push(route.request().url());
      return route.fulfill({ contentType: 'text/html', body: '<title>Song</title>Playing' });
    });
    const { add, done, save } = await openWorkbench(page, 'Dee Jay');
    await add('Music');
    await page.getByLabel('Web address').fill('https://youtu.be/dQw4w9WgXcQ');
    // Nobody has to type what it is called.
    await expect(page.getByLabel('Song')).toHaveValue('Never Gonna Give You Up');
    await expect(page.getByLabel('Artist')).toHaveValue('Rick Astley');
    await page.getByLabel('Web address').fill('youtu.be');
    await done();
    await page.getByRole('button', { name: 'Save my page' }).click();
    await expect(page.getByText('This does not look like a web address.')).toBeVisible();
    await page.getByLabel('Web address').fill('https://youtu.be/dQw4w9WgXcQ');
    await save();

    const music = page.getByRole('region', { name: 'Music' });
    await expect(music).toContainText('Rick Astley');
    // It is not larger in a wide column.
    const { width = 0 } = (await music.locator('.player').boundingBox()) ?? {};
    expect(width).toBeLessThanOrEqual(480);
    expect(asked).toEqual([]);
    await music.getByRole('button', { name: 'Play from YouTube' }).click();
    await expect(page.frameLocator('iframe').getByText('Playing')).toBeVisible();
    expect(asked).toEqual(['https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ?autoplay=1']);
    await music.getByRole('button', { name: 'Stop' }).click();
    await expect(page.locator('iframe')).toHaveCount(0);
  });

  test('collect messages from visitors', async ({ page, browser, baseURL }) => {
    const { add, save } = await openWorkbench(page, 'Greta Guest');
    await add('Guestbook');
    await save();
    const address = page.url();

    const context = await browser.newContext({ baseURL: baseURL ?? '' });
    const visitor = await context.newPage();
    await visitor.goto(address);
    await expect(visitor.getByText('Nobody has written anything yet.')).toBeVisible();
    await logIn(visitor, 'jonas');
    await visitor.reload();
    const text = unique('I was here');
    await visitor.getByLabel('Your message').fill(`${text} :)`);
    await visitor.getByRole('button', { name: 'Send' }).click();
    const messages = visitor.getByRole('region', { name: 'Guestbook' }).getByRole('listitem');
    await expect(messages).toContainText([`${text} 🙂`]);
    await context.close();

    // The bell rings, and leads to the message.
    await page.goto('/');
    await hydrated(page);
    await page.getByRole('button', { name: /^News/ }).click();
    await page.getByRole('link', { name: 'Jonas Berg has written in your guestbook' }).click();
    await expect(page).toHaveURL(`${address}#guestbook`);
    const message = page.getByRole('listitem').filter({ hasText: text });
    await expect(message).toBeInViewport();
    await message.getByRole('button', { name: 'Remove the message of Jonas Berg' }).click();
    await expect(page.getByText('Nobody has written anything yet.')).toBeVisible();
    await page.reload();
    await expect(page.getByText('Nobody has written anything yet.')).toBeVisible();
  });

  test('do not get lost by accident', async ({ page }) => {
    const { side, add } = await openWorkbench(page, 'Lou Loser');
    await add('Note');
    await page.getByLabel('Text').fill('Important');
    const questions: string[] = [];
    let answer = false;
    page.on('dialog', (dialog) => {
      questions.push(dialog.message());
      void (answer ? dialog.accept() : dialog.dismiss());
    });
    await page.getByRole('link', { name: 'Pantoum' }).click();
    await expect.poll(() => questions).toHaveLength(1);
    await expect(page).toHaveURL('/me');
    await expect(side).toHaveText(['Important']);

    answer = true;
    await page.getByRole('link', { name: 'Pantoum' }).click();
    await expect(page).toHaveURL('/');
    expect(questions).toEqual(
      Array(2).fill('You have not saved your page. Do you want to leave it?'),
    );
  });

  test('leave the page as it is until it is saved', async ({ page }) => {
    const { add } = await openWorkbench(page, 'Uma Undecided');
    await publish(page, unique('Still here'));
    await add('Note');
    await page.getByLabel('Text').fill('Or not');
    await page.getByRole('button', { name: 'Leave it as it was' }).click();
    await expect(page).toHaveURL(/\/@uma-undecided/);
    expect(await sections(page)).toEqual(['Stories']);
  });
});
