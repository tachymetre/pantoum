import type { Page } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { expect, loseMouse, pull, scrollToMiddleOf, signUp, test, unique } from './fixtures';

const DESK = 'server/database/seeders/pictures/desk.webp';
const SEA = 'server/database/seeders/pictures/sea.webp';

async function open(page: Page) {
  await signUp(page);
  await page.goto('/write');
  const story = page.getByRole('textbox', { name: 'Story' });
  await story.click();
  return { story, figures: story.locator('figure') };
}

async function publish(page: Page) {
  const title = unique('Pictures');
  await page.getByLabel('Title').fill(title);
  await page.getByRole('button', { name: 'Publish' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(title);
  return { title, story: page.locator('app-story') };
}

test.describe('pictures', () => {
  test('are sent, dressed up and published', async ({ page }) => {
    const { figures } = await open(page);
    await page.getByLabel('Pictures').last().setInputFiles(DESK);
    await expect(figures).toHaveCount(1);

    // The picture is selected already, so its panel is there.
    await page.getByRole('button', { name: 'Frame' }).click();
    await page.getByRole('button', { name: 'polaroid' }).click();
    await page.getByRole('slider', { name: 'Tilt' }).fill('-6');
    await page.getByRole('slider', { name: 'Size' }).fill('70');
    await page.getByLabel('Caption').fill('Do not disturb');
    await page.getByLabel('Description').fill('A laptop and a cup of coffee on a desk');
    const { title, story } = await publish(page);

    const picture = story.getByRole('img', { name: 'A laptop and a cup of coffee on a desk' });
    await expect(story.locator('figure')).toHaveClass('picture polaroid');
    await expect(story.locator('figure')).toHaveAttribute('style', '--width: 70%; --tilt: -6deg');
    await expect(story.locator('figcaption')).toHaveText('Do not disturb');
    await expect
      .poll(() => picture.evaluate((image: HTMLImageElement) => image.naturalWidth))
      .toBeGreaterThan(0);

    // Their addresses are good for ever.
    const address = await picture.evaluate((image: HTMLImageElement) => image.currentSrc);
    const response = await page.request.get(address);
    expect(response.headers()).toMatchObject({
      'content-type': 'image/webp',
      'cache-control': 'public, max-age=31536000, immutable',
    });

    await page.goto('/');
    const card = page.getByRole('article').filter({ hasText: title });
    await expect(card.locator('img')).toBeVisible();
  });

  test('can be pulled into shape', async ({ page }) => {
    const { figures } = await open(page);
    await page.getByLabel('Pictures').last().setInputFiles(SEA);
    await expect(figures).toHaveCount(1);
    await page.getByRole('slider', { name: 'Size' }).fill('60');
    const width = () => page.getByRole('slider', { name: 'Size' }).inputValue().then(Number);

    await pull(page, '.grip.resize', -40, 0);
    await expect.poll(width).toBeLessThan(60);
    await pull(page, '.grip.turn', 30, 0);
    await expect(page.getByRole('slider', { name: 'Tilt' })).not.toHaveValue('0');

    // Every pull is one step to undo.
    await page.keyboard.press('Control+z');
    await expect(page.getByRole('slider', { name: 'Tilt' })).toHaveValue('0');
    await page.keyboard.press('Control+z');
    await expect(page.getByRole('slider', { name: 'Size' })).toHaveValue('60');
  });

  test('do not follow the mouse after another window has come to the front', async ({ page }) => {
    const { figures } = await open(page);
    await page.getByLabel('Pictures').last().setInputFiles(SEA);
    await expect(figures).toHaveCount(1);
    await page.getByRole('slider', { name: 'Size' }).fill('60');
    const width = () => page.getByRole('slider', { name: 'Size' }).inputValue().then(Number);

    const grip = page.locator('.grip.resize');
    const from = await scrollToMiddleOf(grip);
    await page.mouse.move(from.x, from.y);
    await page.mouse.down();
    await page.mouse.move(from.x - 40, from.y, { steps: 5 });
    await loseMouse(grip);
    await page.mouse.move(0, 0);
    await page.mouse.up();
    await expect.poll(width).toBeLessThan(60);

    // The mouse only passes by.
    const [size, now] = [await width(), await scrollToMiddleOf(grip)];
    await page.mouse.move(now.x, now.y);
    await page.mouse.move(now.x - 40, now.y, { steps: 5 });
    await page.mouse.move(0, 0);
    expect(await width()).toBe(size);
  });

  test('stand next to the text', async ({ page }) => {
    const { story, figures } = await open(page);
    await page.getByLabel('Pictures').last().setInputFiles(SEA);
    await expect(figures).toHaveCount(1);
    await page.getByRole('button', { name: 'On the right' }).click();
    await expect(figures).toHaveClass(/right/);
    // Letters do not replace the picture, but go below it.
    await story.press('H');
    await page.keyboard.type('ere is the sea.');
    await expect(figures).toHaveCount(1);
    const [text, picture] = await Promise.all([
      story.getByText('Here is the sea.').boundingBox(),
      figures.boundingBox(),
    ]);
    expect(text?.y).toBeLessThan((picture?.y ?? 0) + (picture?.height ?? 0));
  });

  test('can be pasted and dropped', async ({ page }) => {
    const { story, figures } = await open(page);
    await page.keyboard.type('one');
    const data = [...readFileSync(DESK)];
    await story.evaluate((element, data) => {
      const clipboardData = new DataTransfer();
      clipboardData.items.add(new File([new Uint8Array(data)], 'desk', { type: 'image/webp' }));
      element.dispatchEvent(new ClipboardEvent('paste', { bubbles: true, clipboardData }));
    }, data);
    await expect(figures).toHaveCount(1);

    // The title is not a part of the text, but this must not make the browser leave.
    await page.getByLabel('Title').evaluate((element, data) => {
      const dataTransfer = new DataTransfer();
      dataTransfer.items.add(new File([new Uint8Array(data)], 'desk', { type: 'image/webp' }));
      const event = { bubbles: true, cancelable: true, clientY: 10, dataTransfer };
      if (element.dispatchEvent(new DragEvent('drop', event))) throw new Error('It leaves!');
    }, data);
    await expect(figures).toHaveCount(2);
    await expect(story.locator('> *')).toHaveText(['', 'one', '', '']);
  });

  test('stay in the story, even if there is little text next to them', async ({ page }) => {
    const { figures } = await open(page);
    await page.getByLabel('Pictures').last().setInputFiles(DESK);
    await figures.click();
    const panel = page.locator('app-figure-panel');
    await panel.getByRole('button', { name: 'On the right' }).click();
    await panel.getByLabel('Size').fill('60');

    const bottomOf = async (selector: string) => {
      const box = await page.locator(selector).boundingBox();
      return (box?.y ?? 0) + (box?.height ?? 0);
    };
    await expect(figures).toHaveCSS('float', 'right');
    expect(await bottomOf('figure')).toBeLessThanOrEqual(await bottomOf('app-composer'));
    await page.getByLabel('Title').fill(unique('Tall'));
    await page.getByRole('button', { name: 'Publish' }).click();
    await expect(page).toHaveURL(/\/post\/\d+$/);
    expect(await bottomOf('figure')).toBeLessThanOrEqual(await bottomOf('app-story'));
  });

  test('come back with a draft', async ({ page }) => {
    const { story, figures } = await open(page);
    await page.getByLabel('Pictures').last().setInputFiles(DESK);
    await expect(figures).toHaveCount(1);
    await page.reload();
    await expect(story.locator('figure img')).toBeVisible();
  });

  test('that are none are refused politely', async ({ page }) => {
    const { figures } = await open(page);
    await page
      .getByLabel('Pictures')
      .last()
      .setInputFiles({
        name: 'broken.jpg',
        mimeType: 'image/jpeg',
        buffer: Buffer.from('This is not a picture.'),
      });
    await expect(page.getByText('This picture seems to be broken.')).toBeVisible();
    await expect(figures).toHaveCount(0);
    await expect(page.locator('.uploading')).toHaveCount(0);
  });
});
