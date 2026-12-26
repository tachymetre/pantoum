import { AxeBuilder } from '@axe-core/playwright';
import type { Page } from '@playwright/test';
import { expect, hydrated, logIn, publish, signUp, test, unique } from './fixtures';

/** Looks at the whole page, or only at a part of it, which is much faster. */
async function expectNoViolations(page: Page, part?: string) {
  const axe = new AxeBuilder({ page });
  if (part) axe.include(part);
  const { violations } = await axe.analyze();
  expect(violations.map(({ id, nodes }) => ({ id, nodes: nodes.map(({ html }) => html) }))).toEqual(
    [],
  );
}

const COLORS = ['red', 'orange', 'yellow', 'green', 'teal', 'blue', 'purple', 'pink', 'gray'];

async function publishEverything(page: Page): Promise<number> {
  const text = (text: string, type: string, attrs: object) => ({
    type: 'text',
    text: `${text} `,
    marks: [{ type, attrs }],
  });
  const lines = [
    COLORS.map((color) => text(color, 'color', { color })),
    ...['marker', 'box', 'line', 'wavy', 'circle'].map((look) =>
      COLORS.map((color) => text(`${look} ${color}`, 'highlight', { look, color })),
    ),
    ['glow', 'shadow', 'bounce'].map((effect) => text(effect, 'effect', { effect })),
    ['small', 'large', 'huge'].map((size) => text(size, 'size', { size })),
  ];
  const content = lines.map((content) => ({ type: 'paragraph', content }));
  await signUp(page);
  const { id } = await publish(page, unique('Everything'), { type: 'doc', content });
  return id;
}

const PAGES = {
  'the list of stories': '/',
  'a story': '/post/5',
  'a profile': '/@kate-hill',
  'a profile at night': '/@sandra-dang',
  'the login page': '/login',
  'the registration page': '/register',
  'an empty search': '/?search=supercalifragilistic',
};

for (const colorScheme of ['light', 'dark'] as const) {
  test.describe(`in ${colorScheme} mode`, () => {
    test.use({ colorScheme });

    for (const [name, path] of Object.entries(PAGES)) {
      test(`${name} is accessible`, async ({ page }) => {
        await page.goto(path);
        await expectNoViolations(page);
      });
    }

    test('the editor is accessible', async ({ page }) => {
      await logIn(page);
      await page.goto('/write');
      await expect(page.getByRole('textbox', { name: 'Story' })).toBeVisible();
      await expectNoViolations(page);
      await page.getByRole('button', { name: 'Publish' }).click();
      await expect(page.getByText('Your story needs a title.')).toBeVisible();
      await expectNoViolations(page);
    });

    test('the panels of the editor are accessible', async ({ page }) => {
      await logIn(page);
      await page.goto('/write');
      const menus = page.getByRole('toolbar').locator('.tool[popovertarget]:enabled');
      await expect(menus).toHaveCount(10);
      for (const menu of await menus.all()) {
        await menu.click();
        await expect(page.locator('.panel:popover-open')).toHaveCount(1);
        await expectNoViolations(page, '.panel:popover-open');
      }
    });

    test('every format can be read', async ({ page }) => {
      const id = await publishEverything(page);
      await page.goto(`/post/${id}`);
      await expectNoViolations(page);
    });

    test('music and videos are accessible', async ({ page }) => {
      // What YouTube puts into its frame is up to YouTube.
      const body = '<html lang="en"><title>Song</title><main><h1>Song</h1></main>';
      await page.route(/youtube-nocookie\.com/, (route) =>
        route.fulfill({ contentType: 'text/html', body }),
      );
      const content = ['television', 'turntable', 'cassette'].map((look) => ({
        type: 'player',
        attrs: { source: 'youtube/dQw4w9WgXcQ', look, title: `On a ${look}`, artist: 'Somebody' },
      }));
      await signUp(page);
      const { id } = await publish(page, unique('Loud'), { type: 'doc', content });
      await page.goto(`/post/${id}`);
      await expectNoViolations(page, 'app-story');
      for (const button of await page.getByRole('button', { name: /^Play from YouTube/ }).all()) {
        await button.click();
        await expect(page.locator('app-story iframe')).toHaveCount(1);
        await expectNoViolations(page, 'app-story');
        await page.getByRole('button', { name: /^Stop/ }).click();
      }

      await page.goto(`/post/${id}/edit`);
      await page.locator('.composer .player').first().click();
      await expect(page.getByRole('group', { name: 'Music or video' })).toBeVisible();
      await expectNoViolations(page, 'main');
    });

    test('the page to change a profile is accessible', async ({ page }) => {
      await logIn(page);
      await page.goto('/me');
      await hydrated(page);
      await expectNoViolations(page);
      await page.getByRole('button', { name: 'Change what it says about me' }).click();
      await page.getByRole('button', { name: 'Choose an emoji' }).click();
      await expect(page.getByRole('button', { name: 'grinning face', exact: true })).toBeVisible();
      await expectNoViolations(page, 'form');
      await page.getByRole('button', { name: /^Move Stories/ }).click();
      await expect(page.getByRole('button', { name: 'Move down' })).toBeVisible();
      await expectNoViolations(page, '.moves:popover-open');
    });

    test('the forms for boxes are accessible', async ({ page }) => {
      await signUp(page);
      await page.goto('/me');
      await hydrated(page);
      for (const name of ['Note', 'List', 'Photos', 'Music', 'Guestbook', 'Friends']) {
        await page.getByRole('button', { name: 'Add a box' }).click();
        if (name === 'Note') await expectNoViolations(page, '.panel:popover-open');
        await page
          .getByRole('group', { name: 'Add a box' })
          .getByText(name, { exact: true })
          .click();
        await expect(page.getByRole('button', { name: 'Done' })).toBeVisible();
        await expectNoViolations(page, 'app-box-form');
      }
      await page.getByRole('button', { name: 'Save my page' }).click();
      await expect(page.getByText('Please tell us which song this is.')).toBeVisible();
      await expectNoViolations(page);
    });

    test('the stories of friends are accessible', async ({ page }) => {
      await logIn(page);
      await page.goto('/');
      await expect(page.getByRole('region', { name: 'From your friends' })).toBeVisible();
      await expectNoViolations(page);
      await page.goto('/@jonas-berg');
      await expect(page.getByRole('button', { name: 'Your friend' })).toBeVisible();
      await expectNoViolations(page);
    });

    test('the news are accessible', async ({ page }) => {
      await logIn(page);
      await page.goto('/');
      await hydrated(page);
      await page.getByRole('button', { name: /^News/ }).click();
      await expect(page.getByRole('group', { name: 'News' }).getByRole('link')).not.toHaveCount(0);
      await expectNoViolations(page, '#news');
    });

    test('the user menu is accessible', async ({ page }) => {
      await logIn(page);
      await page.goto('/');
      await page.getByRole('button', { name: 'Menu of Sandra Dang' }).click();
      await expect(page.getByRole('button', { name: 'Log out' })).toBeVisible();
      await expectNoViolations(page);
    });
  });
}

test('the keyboard is enough', async ({ page, isMobile }) => {
  test.skip(isMobile, 'Phones have no keyboard.');
  await logIn(page);
  await page.goto('/');
  await hydrated(page);
  await page.keyboard.press('Tab');
  await expect(page.getByRole('link', { name: 'Skip to the content' })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('main')).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(page.getByRole('link', { name: 'Show all of them' })).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(page.getByTestId('post-title').first()).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/\/post\/\d+$/);

  const menu = page.getByRole('button', { name: 'Menu of Sandra Dang' });
  await menu.focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('button', { name: 'Log out' })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('button', { name: 'Log out' })).toBeHidden();
  await expect(menu).toBeFocused();
});
