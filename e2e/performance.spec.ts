import { type Page } from '@playwright/test';
import { expect, hydrated, test } from './fixtures';

/** What a page has loaded so far, compressed as it was sent. */
function downloads(page: Page) {
  return page.evaluate(() =>
    (performance.getEntriesByType('resource') as PerformanceResourceTiming[]).map((entry) => ({
      path: new URL(entry.name).pathname,
      kind: /\.(js|woff2|webp)$/.exec(entry.name)?.[1] ?? 'other',
      size: entry.encodedBodySize,
    })),
  );
}

/** How much of what the visitor sees has moved without a reason. Google calls less than 0.1 good. */
function shifts(page: Page) {
  return page.evaluate(
    () =>
      new Promise<number>((resolve) => {
        let sum = 0;
        new PerformanceObserver((list) => {
          for (const entry of list.getEntries())
            sum += (entry as unknown as { value: number }).value;
        }).observe({ type: 'layout-shift', buffered: true });
        setTimeout(() => {
          resolve(sum);
        }, 100);
      }),
  );
}

test.describe('performance', () => {
  // The last one is a story with a video.
  for (const path of ['/', '/post/45', '/@sandra-dang', '/post/43']) {
    test(`${path} stays small and still`, async ({ page }) => {
      await page.goto(path);
      await hydrated(page);
      await page.waitForLoadState('networkidle');
      expect(await shifts(page)).toBeLessThan(0.05);

      const files = await downloads(page);
      const scripts = files.filter(({ kind }) => kind === 'js');
      expect(scripts.reduce((sum, { size }) => sum + size, 0)).toBeLessThan(128_000);
      expect(files.filter(({ path }) => path.startsWith('/api/'))).toEqual([]);
    });
  }

  test('the next page is there before it is needed', async ({ page }) => {
    await page.goto('/');
    await hydrated(page);
    await page.waitForLoadState('networkidle');
    const scripts: string[] = [];
    page.on('request', (request) => {
      if (request.resourceType() === 'script') scripts.push(request.url());
    });

    const link = page.getByTestId('post-title').first();
    const title = await link.innerText();
    await link.click();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(title);
    await page.getByRole('article').getByRole('link').first().click();
    await expect(page).toHaveURL(/\/@/);
    expect(scripts).toEqual([]);
  });

  test('visitors who come back only load the page itself', async ({ page }) => {
    const files = (areNew: boolean) =>
      page.evaluate(
        (areNew) =>
          (performance.getEntriesByType('resource') as PerformanceResourceTiming[])
            .filter(({ transferSize }) => !areNew || transferSize > 0)
            .map(({ name }) => name),
        areNew,
      );
    await page.goto('/');
    await hydrated(page);
    await page.waitForLoadState('networkidle');
    const known = await files(false);
    await page.goto('/?tag=travel');
    await page.goto('/');
    await page.waitForLoadState('networkidle');
    // In the meantime, another test may have published a story with a picture.
    const isNews = (name: string) => name.includes('/storage/') && !known.includes(name);
    expect((await files(true)).filter((name) => !isNews(name))).toEqual([]);
  });
});
