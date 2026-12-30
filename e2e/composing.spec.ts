import type { Page } from '@playwright/test';
import { expect, loseMouse, signUp, test, unique } from './fixtures';

/** Opens the editor with some paragraphs. */
async function compose(page: Page, ...paragraphs: string[]) {
  await signUp(page);
  await page.goto('/write');
  const story = page.getByRole('textbox', { name: 'Story' });
  await story.click();
  for (const [i, paragraph] of paragraphs.entries()) {
    if (i > 0) await page.keyboard.press('Enter');
    await page.keyboard.type(paragraph);
  }
  const blocks = story.locator('> *');
  await expect(blocks).toHaveText(paragraphs.length > 0 ? paragraphs : ['']);
  return { story, blocks, tool: (name: string) => page.getByRole('button', { name }) };
}

/** Moves the cursor, and gives the editor the moment to notice that no human would take away. */
async function press(page: Page, key: string, times = 1) {
  for (let i = 0; i < times; i++) await page.keyboard.press(key);
  await page.evaluate(
    () => new Promise((resolve) => requestAnimationFrame(() => setTimeout(resolve))),
  );
}

async function publish(page: Page) {
  await page.getByLabel('Title').fill(unique('Composed'));
  await page.getByRole('button', { name: 'Publish' }).click();
  await expect(page).toHaveURL(/\/post\/\d+$/);
  return page.locator('app-story');
}

test.describe('composing', () => {
  test('gives the text all kinds of formats, and readers see the same', async ({ page }) => {
    const { story, tool } = await compose(page, 'This is so cool');
    await press(page, 'Shift+ArrowLeft', 4);
    await tool('Highlight').click();
    await tool('pink').click();
    await tool('circle').click();
    await tool('Size and effects').click();
    await tool('huge').click();
    await page.keyboard.press('Escape');
    await page.keyboard.press('Control+b');
    await press(page, 'ArrowRight');
    await press(page, 'Enter');
    await tool('Kind of text').click();
    await tool('Quote').click();
    await tool('Alignment').click();
    await tool('Center').click();
    await tool('Color of the text').click();
    await tool('teal').click();
    await page.keyboard.press('Escape');
    await page.keyboard.type('Indeed');

    const html = await story.innerHTML();
    expect(html).toBe(
      '<p>This is so <span class="huge"><mark class="circle pink"><strong>cool</strong></mark></span></p>' +
        '<blockquote class="center"><span class="ink teal">Indeed</span></blockquote>',
    );
    const published = await publish(page);
    expect(await published.innerHTML()).toBe(html);

    // Again, this time from the server.
    await page.reload();
    expect(await published.innerHTML()).toBe(html);
  });

  test('turns smileys into emoji, and has many more', async ({ page }) => {
    const { story, tool } = await compose(page);
    await page.keyboard.type('Hi :) I <3 you ');
    await tool('Emoji').click();
    await page.getByRole('searchbox', { name: 'Search for emoji' }).fill('unicorn');
    await tool('unicorn').click();
    await page.keyboard.press('Escape');
    await expect(page.getByRole('searchbox', { name: 'Search for emoji' })).toBeHidden();
    await page.keyboard.type('! :D');
    await page.keyboard.press('Enter');
    await expect(story.locator('p')).toHaveText(['Hi 🙂 I ❤️ you 🦄! 😄', '']);
  });

  test('makes links', async ({ page }) => {
    const { story, tool } = await compose(page, 'Look here');
    await press(page, 'Shift+ArrowLeft', 4);
    await tool('Link').click();
    const address = page.getByRole('textbox', { name: 'Web address' });
    await expect(address).toBeFocused();
    await address.fill('nonsense');
    await address.press('Enter');
    await expect(address).toHaveAccessibleDescription('This does not look like a web address.');
    await address.fill('example.com/stories');
    await address.press('Enter');
    await expect(address).toBeHidden();
    await expect(story.getByRole('link', { name: 'here' })).toHaveAttribute(
      'href',
      'https://example.com/stories',
    );
  });

  test('moves blocks with the mouse', async ({ page, isMobile }) => {
    test.skip(isMobile, 'Phones have no mouse.');
    const { blocks } = await compose(page, 'one', 'two', 'three', 'four');
    await blocks.nth(3).hover();
    await page.getByRole('button', { name: 'Move or change this block' }).hover();
    await page.mouse.down();
    const target = await blocks.nth(1).boundingBox();
    if (!target) throw new Error('There is no second block.');
    await page.mouse.move(target.x, target.y + 30, { steps: 5 });
    await page.mouse.move(target.x, target.y + 2, { steps: 5 });
    await page.mouse.up();
    await expect(blocks).toHaveText(['one', 'four', 'two', 'three']);
    await expect(page.getByText('This is now block 2 of 4.')).toBeAttached();

    await page.keyboard.press('Control+z');
    await expect(blocks).toHaveText(['one', 'two', 'three', 'four']);
  });

  test('does not scroll for ever while somebody holds a block', async ({ page, isMobile }) => {
    test.skip(isMobile, 'Phones have no mouse.');
    const { blocks } = await compose(page, ...Array.from({ length: 30 }, (_, i) => `${i}`));
    const height = () => page.evaluate(() => document.documentElement.scrollHeight);
    const before = await height();
    await blocks.last().hover();
    await page.getByRole('button', { name: 'Move or change this block' }).hover();
    await page.mouse.down();
    await page.mouse.move(400, 710, { steps: 5 });
    await expect(page.locator('.ghost')).toBeVisible();
    await expect
      .poll(() => page.evaluate(() => scrollY + innerHeight === document.body.scrollHeight))
      .toBe(true);
    expect(await height()).toBe(before);
    await page.mouse.up();
  });

  test('changes its mind with the escape key', async ({ page, isMobile }) => {
    test.skip(isMobile, 'Phones have no keyboard.');
    const { blocks } = await compose(page, 'one', 'two', 'three');
    await blocks.nth(2).hover();
    await page.getByRole('button', { name: 'Move or change this block' }).hover();
    await page.mouse.down();
    const target = await blocks.first().boundingBox();
    await page.mouse.move(target?.x ?? 0, target?.y ?? 0, { steps: 5 });
    await expect(page.locator('.ghost')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.locator('.ghost')).toHaveCount(0);
    await page.mouse.up();
    await expect(blocks).toHaveText(['one', 'two', 'three']);
  });

  test('lets go of a block when another window comes to the front', async ({ page, isMobile }) => {
    test.skip(isMobile, 'Phones show one window at a time.');
    const { blocks, tool } = await compose(page, 'one', 'two', 'three');
    await blocks.nth(2).hover();
    const handle = tool('Move or change this block');
    await handle.hover();
    await page.mouse.down();
    const target = await blocks.first().boundingBox();
    await page.mouse.move(target?.x ?? 0, target?.y ?? 0, { steps: 5 });
    await expect(page.locator('.ghost')).toBeVisible();
    await loseMouse(handle);
    await page.mouse.move(0, 0);
    await page.mouse.up();
    await expect(page.locator('.ghost')).toHaveCount(0);
    await expect(blocks).toHaveText(['one', 'two', 'three']);

    // The keyboard is there for the text again.
    await blocks.nth(2).click();
    await page.keyboard.type('!');
    await expect(blocks.nth(2)).toContainText('!');
  });

  test('moves blocks with the keyboard', async ({ page }) => {
    const { blocks } = await compose(page, 'one', 'two', 'three');
    await page.keyboard.press('Alt+ArrowUp');
    await expect(blocks).toHaveText(['one', 'three', 'two']);
    await page.keyboard.press('Alt+ArrowUp');
    await page.keyboard.press('Alt+ArrowUp');
    await expect(blocks).toHaveText(['three', 'one', 'two']);
    // The cursor has come along.
    await page.keyboard.type('!');
    await expect(blocks).toHaveText(['three!', 'one', 'two']);
  });

  test('moves, copies and deletes blocks with a menu', async ({ page }) => {
    const { blocks, tool } = await compose(page, 'one', 'two', 'three');
    const handle = tool('Move or change this block');
    await handle.click();
    await tool('Move up').click();
    await expect(blocks).toHaveText(['one', 'three', 'two']);
    await blocks.first().click();
    await handle.click();
    await expect(tool('Move up')).toBeDisabled();
    await tool('Duplicate').click();
    await expect(blocks).toHaveText(['one', 'one', 'three', 'two']);
    await blocks.nth(2).click();
    await handle.click();
    await tool('Delete').click();
    await expect(blocks).toHaveText(['one', 'one', 'two']);
  });

  test('keeps what was not published', async ({ page }) => {
    const { story } = await compose(page, 'I was not');
    await page.getByLabel('Title').fill('Unfinished');
    // No time to save anything: the window is gone at once.
    await page.reload();
    await expect(page.getByLabel('Title')).toHaveValue('Unfinished');
    await expect(story).toHaveText('I was not');

    await page.getByRole('button', { name: 'Start over' }).click();
    await expect(page.getByLabel('Title')).toHaveValue('');
    await expect(story).toHaveText('');
    await page.reload();
    await expect(page.getByLabel('Title')).toHaveValue('');
  });

  test.describe('without a text', () => {
    test.use({ allowedErrors: /status of 422/ });

    test('asks for one', async ({ page }) => {
      await compose(page);
      await page.getByLabel('Title').fill('Nothing');
      await page.getByRole('button', { name: 'Publish' }).click();
      await expect(page.getByRole('alert')).toHaveText('There is nothing to read yet.');
    });
  });
});
