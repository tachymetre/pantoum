import type { Page } from '@playwright/test';
import { expect, hydrated, publish, pull, signUp, test, unique } from './fixtures';

const CLIP = 'https://youtu.be/dQw4w9WgXcQ?t=42';
const TRACK = 'open.spotify.com/track/4uLU6hMCjMI75M1A2tKUQC';

/** Stands in for the players of YouTube and Spotify, and remembers what they have been asked for. */
async function listenIn(page: Page): Promise<string[]> {
  const asked: string[] = [];
  await page.route(/youtube-nocookie\.com|spotify\.com/, (route) => {
    asked.push(route.request().url());
    return route.fulfill({ contentType: 'text/html', body: '<title>Song</title>Playing' });
  });
  return asked;
}

async function open(page: Page) {
  await signUp(page);
  await page.goto('/write');
  const story = page.getByRole('textbox', { name: 'Story' });
  await story.click();
  return {
    story,
    players: story.locator('.player'),
    paste: (text: string) =>
      story.evaluate((element, text) => {
        const clipboardData = new DataTransfer();
        clipboardData.setData('text/plain', text);
        const event = { bubbles: true, cancelable: true, clipboardData };
        element.dispatchEvent(new ClipboardEvent('paste', event));
      }, text),
  };
}

const player = (look: string, title: string, source = 'youtube/dQw4w9WgXcQ') => ({
  type: 'player',
  attrs: { source, look, title },
});

async function publishPlayers(page: Page, ...content: object[]) {
  await signUp(page);
  return publish(page, unique('Loud'), { type: 'doc', content });
}

test.describe('music and videos', () => {
  test('appear when somebody pastes an address, and play for readers', async ({ page }) => {
    const asked = await listenIn(page);
    const { players, paste } = await open(page);
    await page.keyboard.type('This has been in my head all day:');
    await page.keyboard.press('Enter');
    await paste(CLIP);

    // Nobody has to type what it is called.
    await expect(players.getByRole('link')).toHaveText('Never Gonna Give You Up');
    // The player is selected already, so its panel is there.
    const panel = page.getByRole('group', { name: 'Music or video' });
    await expect(panel.getByLabel('Name of the song or video')).toHaveValue(
      'Never Gonna Give You Up',
    );
    await expect(panel.getByLabel('Artist')).toHaveValue('Rick Astley');
    await panel.getByRole('slider', { name: 'Size' }).fill('60');
    await panel.getByRole('slider', { name: 'Tilt' }).fill('-5');
    // A click selects it, and does not play anything.
    await players.click();
    const title = unique('Loud');
    await page.getByRole('textbox', { name: 'Title' }).fill(title);
    await page.getByRole('button', { name: 'Publish' }).click();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(title);

    const television = page.locator('app-story .television');
    await expect(television).toHaveAttribute('style', '--width: 60%; --tilt: -5deg');
    await expect(television).toContainText('Rick Astley');
    expect(asked).toEqual([]);
    await television.getByRole('button', { name: 'Play from YouTube' }).click();
    await expect(page.frameLocator('.television .frame iframe').getByText('Playing')).toBeVisible();
    expect(asked).toEqual([
      'https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ?autoplay=1&start=42',
    ]);
    // It is large enough now, and straight.
    const [screen, text] = await Promise.all([
      television.locator('.frame').boundingBox(),
      page.locator('app-story').boundingBox(),
    ]);
    expect(screen?.width).toBeCloseTo(Math.min(480, text?.width ?? 0), 0);
    await television.getByRole('button', { name: 'Stop: Never Gonna Give You Up' }).click();
    await expect(page.locator('iframe')).toHaveCount(0);
  });

  test('come from the toolbar, and move like everything else', async ({ page }) => {
    const { story, players } = await open(page);
    await page.keyboard.type('First');
    await page.getByRole('button', { name: 'Music and videos' }).press('Enter');
    const address = page.getByRole('textbox', { name: 'Address of a song or a video' });
    await expect(address).toBeFocused();
    await address.fill('example.com');
    await address.press('Enter');
    await expect(page.getByRole('alert')).toContainText('Only songs and videos on YouTube');
    await address.fill(TRACK);
    await address.press('Enter');
    await expect(address).toBeHidden();
    await expect(players).toHaveClass(/turntable/);
    await expect(players).toContainText('Never Gonna Give You UpRick Astley');

    const kinds = () => story.locator('> *').evaluateAll((all) => all.map((one) => one.tagName));
    await expect.poll(kinds).toEqual(['P', 'FIGURE', 'P']);
    await page.keyboard.press('Alt+ArrowUp');
    await expect.poll(kinds).toEqual(['FIGURE', 'P', 'P']);
    // Letters do not replace it, but go below it.
    await page.keyboard.type('Loud');
    await expect(story.locator('> *')).toHaveText([/Play from Spotify/, 'Loud', 'First', '']);
    for (let i = 0; i < 3; i++) await page.keyboard.press('Control+z');
    await expect(players).toHaveCount(0);
  });

  test('have whatever name their author likes', async ({ page }) => {
    const { players, paste } = await open(page);
    // Whoever is fast enough does not get another one.
    await page.route('**/api/v1/recordings/**', async (route) => {
      await page.getByLabel('Name of the song or video').fill('Our song');
      await route.continue();
    });
    const answered = page.waitForResponse('**/api/v1/recordings/**');
    await paste(CLIP);
    await answered;
    await page.getByLabel('Artist').fill('You and me');
    await page.getByLabel('Artist').press('Enter');
    await expect(players).toContainText('Our songYou and me');
    await expect(page.getByLabel('Name of the song or video')).toHaveValue('Our song');
  });

  test.describe(() => {
    test.use({ allowedErrors: /status of 404/ });

    test('tell their author at once if they do not play here', async ({ page }) => {
      const { players, paste } = await open(page);
      await paste('https://youtu.be/AAAAAAAAAAA');
      await expect(page.getByText('YouTube does not let anybody play this here.')).toBeVisible();
      await expect(players).toHaveCount(1);
    });
  });

  test('can be another device, but not too small', async ({ page }) => {
    const { players, paste } = await open(page);
    await paste(CLIP);
    await page.getByRole('button', { name: 'Device' }).click();
    await page.getByRole('button', { name: 'cassette' }).click();
    await expect(players).toHaveClass(/cassette/);
    const size = page.getByRole('slider', { name: 'Size' });
    await expect(size).toHaveValue('55');
    await pull(page, '.grip.resize', -100, 0);
    await expect(size).toHaveValue('40');
    await page.keyboard.press('Control+z');
    await expect(size).toHaveValue('55');

    await page.reload();
    await expect(players, 'the draft still has it').toHaveClass(/cassette/);
  });

  test('play one after the other', async ({ page }) => {
    const asked = await listenIn(page);
    const spotify = 'spotify/track/4uLU6hMCjMI75M1A2tKUQC';
    const { id } = await publishPlayers(
      page,
      player('turntable', 'One'),
      player('cassette', 'Two', spotify),
    );
    await page.goto(`/post/${id}`);
    await page.getByRole('button', { name: 'Play from YouTube: One' }).click();
    await expect(page.locator('.turntable iframe')).toBeVisible();
    // Everything on it starts it, not only the button.
    await page.locator('.cassette .parts').click();
    await expect(page.locator('.cassette iframe')).toBeVisible();
    await expect(page.locator('.turntable iframe')).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Play from YouTube: One' })).toBeVisible();
    await page.locator('.cassette .parts').click();
    await expect(page.locator('.cassette iframe')).toBeVisible();
    expect(asked).toHaveLength(2);
  });

  test('only load what they need when somebody points at them', async ({ page }) => {
    await listenIn(page);
    const { id } = await publishPlayers(page, player('television', 'One'));
    const scripts: string[] = [];
    page.on('request', (request) => {
      if (request.resourceType() === 'script') scripts.push(request.url());
    });
    await page.goto(`/post/${id}`);
    await hydrated(page);
    await page.waitForLoadState('networkidle');
    const before = scripts.length;
    await page.locator('.television').hover();
    await expect.poll(() => scripts.length).toBeGreaterThan(before);
    await page.getByRole('button', { name: 'Play from YouTube' }).click();
    await expect(page.locator('.television iframe')).toBeVisible();
  });

  test('are there at once when somebody comes from another page', async ({ page }) => {
    await page.goto('/@kate-hill');
    await hydrated(page);
    await page.getByRole('link', { name: 'The cat who works from home' }).first().click();
    await expect(page).toHaveURL(/\/post\/\d+$/);
    await expect(page.getByRole('link', { name: 'Keyboard Cat' })).toBeVisible();
    await expect(page.locator('.television .frame')).toHaveCSS('display', 'grid');
  });

  test('are a link without JavaScript', async ({ page, browser, baseURL }) => {
    const { id } = await publishPlayers(page, player('television', 'One'));
    const context = await browser.newContext({ baseURL: baseURL ?? '', javaScriptEnabled: false });
    const plain = await context.newPage();
    await plain.goto(`/post/${id}`);
    await expect(plain.locator('.television .frame')).toHaveCSS('display', 'grid');
    await expect(plain.getByRole('link', { name: 'One' })).toHaveAttribute(
      'href',
      'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
    );
    await expect(plain.locator('.television button')).toBeHidden();
    await context.close();
  });
});
