import { AxeBuilder } from '@axe-core/playwright';
import { expect, hydrated, publish, signUp, story, test, unique } from './fixtures';

const THEME = {
  page: '#0b1033',
  backdrop: 'stars',
  paper: '#1a1d45',
  accent: '#ffd166',
  font: 'lora',
  titleFont: 'playfair',
  weather: 'snow',
};

test.describe('looks', () => {
  test('are chosen in the editor, and shown to readers and on the card', async ({ page }) => {
    await signUp(page);
    await page.goto('/write');
    const title = unique('Pretty');
    await page.getByLabel('Title').fill(title);
    await page.getByLabel('Title').press('Enter');
    await page.keyboard.type('Look at me!');

    await page.getByRole('button', { name: 'Look', exact: true }).click();
    const panel = page.locator('app-look-panel');
    await panel.getByRole('button', { name: 'Terminal' }).click();
    await panel.getByRole('button', { name: 'hearts' }).first().click();
    await panel.getByLabel('Color of links and ornaments').fill('#ff8800');
    await panel.getByRole('button', { name: 'Comic' }).first().click();
    await page.keyboard.press('Escape');
    await expect(panel).toBeHidden();
    await expect(page.locator('form > app-backdrop > .hearts')).toBeAttached();
    await page.getByRole('button', { name: 'Publish' }).click();

    const heading = page.getByRole('heading', { level: 1 });
    await expect(heading).toHaveText(title);
    await expect(heading).toHaveCSS('font-family', /^Bangers/);
    await expect(page.getByText('Look at me!')).toHaveCSS('font-family', /^"Space Mono"/);
    await expect(page.locator('article')).toHaveCSS('background-color', 'rgb(13, 22, 15)');
    await expect(page.locator('.pattern')).toHaveClass(/hearts/);

    await page.goto('/');
    const card = page.locator('app-post-card').filter({ hasText: title });
    await expect(card.locator('article')).toHaveCSS('background-color', 'rgb(13, 22, 15)');
    await expect(card.getByRole('heading')).toHaveCSS('font-family', /^Bangers/);
  });

  test('come with the page, before any script has run', async ({ browser, baseURL, page }) => {
    await signUp(page);
    const { id } = await publish(page, unique('Early'), story('Hello'), THEME);
    const context = await browser.newContext({ baseURL, javaScriptEnabled: false });
    const reader = await context.newPage();
    const fonts: string[] = [];
    reader.on('request', (request) => {
      if (request.resourceType() === 'font') fonts.push(new URL(request.url()).pathname);
    });
    await reader.goto(`/post/${id}`, { waitUntil: 'networkidle' });
    await expect(reader.locator('article')).toHaveCSS('background-color', 'rgb(26, 29, 69)');
    await expect(reader.getByRole('heading', { level: 1 })).toHaveCSS(
      'font-family',
      /^"Playfair Display"/,
    );
    // Only what this text needs: no Vietnamese letters, and no other fonts.
    expect(fonts.sort()).toEqual([
      expect.stringContaining('/fonts/lora-latin-'),
      expect.stringContaining('/fonts/playfair-display-latin-'),
    ]);
    await context.close();
  });

  test('snow until somebody wants it to stop', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await signUp(page);
    const { id } = await publish(page, unique('Snow'), story('Brrr.'), THEME);
    await page.goto(`/post/${id}`);
    await hydrated(page);
    await expect(page.locator('.sky i')).toHaveCount(18);
    await page.getByRole('button', { name: 'Stop the snow' }).click();
    await expect(page.locator('.sky')).toHaveCount(0);
    await page.reload();
    await expect(page.getByRole('button', { name: 'Bring back the snow' })).toBeVisible();
    await expect(page.locator('.sky')).toHaveCount(0);
  });

  test('do not move for people who do not want that', async ({ page }) => {
    await signUp(page);
    const { id } = await publish(page, unique('Calm'), story('Quiet.'), THEME);
    await page.goto(`/post/${id}`);
    await expect(page.locator('.sky')).toBeHidden();
    await expect(page.getByRole('button', { name: 'Stop the snow' })).toBeHidden();
  });

  test('are kept with the draft', async ({ page }) => {
    await signUp(page);
    await page.goto('/write');
    await page.getByRole('button', { name: 'Look', exact: true }).click();
    await page.getByRole('button', { name: 'Bubblegum' }).click();
    await page.reload();
    await expect(page.locator('.pattern.dots').first()).toBeAttached();
    await page.getByRole('button', { name: 'Start over' }).click();
    await expect(page.locator('.pattern')).toHaveCount(0);
  });

  test('are all accessible', async ({ page }) => {
    await signUp(page);
    await page.goto('/write');
    await page.getByLabel('Title').fill('Can you read this?');
    await page.getByLabel('Title').press('Enter');
    await page.keyboard.type('I hope so.');
    const look = page.getByRole('button', { name: 'Look', exact: true });
    await look.click();
    const presets = page.locator('.presets button');
    await expect(presets).toHaveCount(10);
    const names = await presets.allInnerTexts();
    await page.keyboard.press('Escape');
    for (const name of names) {
      await look.click();
      await page.locator('.presets').getByRole('button', { name: name.trim() }).click();
      await page.keyboard.press('Escape');
      const { violations } = await new AxeBuilder({ page }).include('.sheet').analyze();
      expect(violations.map(({ id, nodes }) => [name, id, nodes.map(({ html }) => html)])).toEqual(
        [],
      );
    }
  });
});
