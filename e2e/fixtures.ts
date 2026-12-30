import {
  type BrowserContext,
  test as base,
  expect,
  type Locator,
  type Page,
} from '@playwright/test';

export { expect };

export interface Options {
  /** Which messages in the console are part of a test. */
  allowedErrors: RegExp;
  /** The time from one key to the next, in milliseconds. Only those who are watching need it. */
  keyDelay: number;
}

/** When Playwright records a trace, it tries to read pictures that were not sent yet. Our security policy forbids that. */
const FROM_PLAYWRIGHT = "Connecting to 'blob:";

export const test = base.extend<Options & { guard: undefined }>({
  allowedErrors: [/^$/, { option: true }],
  keyDelay: [0, { option: true }],

  /** A test fails if anything goes wrong on a page, even if nobody would see it. That counts for all of its windows. */
  guard: [
    async ({ browser, allowedErrors }, use) => {
      const problems: string[] = [];
      const listen = (context: BrowserContext) => {
        context.on('weberror', (event) => problems.push(event.error().message));
        context.on('console', (message) => {
          if (['error', 'warning'].includes(message.type())) problems.push(message.text());
        });
      };
      browser.on('context', listen);
      await use(undefined);
      browser.off('context', listen);
      const isExpected = (text: string) =>
        allowedErrors.test(text) || text.startsWith(FROM_PLAYWRIGHT);
      expect(problems.filter((problem) => !isExpected(problem))).toEqual([]);
    },
    { auto: true },
  ],

  page: async ({ page, keyDelay }, use) => {
    const type = page.keyboard.type.bind(page.keyboard);
    page.keyboard.type = (text, options) => type(text, { delay: keyDelay, ...options });
    await use(page);
  },
});

/** Sends a change to the API in the name of the visitor, as the app would. */
export async function send(
  page: Page,
  method: 'DELETE' | 'POST' | 'PUT',
  path: string,
  data?: object,
) {
  await page.request.get('/api/v1/csrf-cookie');
  const cookies = await page.context().cookies();
  const token = cookies.find(({ name }) => name === 'XSRF-TOKEN')?.value ?? '';
  const response = await page.request.fetch(`/api/v1/${path}`, {
    method,
    data,
    headers: { 'X-XSRF-TOKEN': decodeURIComponent(token) },
  });
  expect(response.ok(), `${method} ${path}: ${response.status()}`).toBe(true);
  return response;
}

/** Logs in one of the people of the seeder, without going through the form. */
export async function logIn(page: Page, name = 'sandra') {
  await send(page, 'POST', 'session', { email: `${name}@example.com`, password: 'secret' });
}

let count = 0;

/** Text that no other test uses, because they all share one database. */
export function unique(text: string): string {
  return `${text} ${process.pid.toString(36)}${Date.now().toString(36)}${count++}`;
}

/** Somebody new, whose stories no other test touches. */
export async function signUp(page: Page, name = 'Robin Reed') {
  const email = `${unique('new').replace(' ', '-')}@example.com`;
  await send(page, 'POST', 'users', { name, email, password: 'a good password' });
  return { name, email, password: 'a good password' };
}

/** Every text is a paragraph. */
export function story(...paragraphs: string[]) {
  const content = paragraphs.map((text) => ({
    type: 'paragraph',
    content: [{ type: 'text', text }],
  }));
  return { type: 'doc', content };
}

export async function publish(
  page: Page,
  title: string,
  body: object = story('Once upon a time'),
  theme: object | null = null,
) {
  const response = await send(page, 'POST', 'posts', { title, body, theme, tags: [] });
  return (await response.json()) as { id: number };
}

/** Resolves when the app has taken over the page that came from the server. */
export async function hydrated(page: Page) {
  await page.waitForFunction(() => document.querySelector('[jsaction]') === null);
}

/** Asks the server something, but holds the answer back. Returns a function that lets it through. */
export async function holdBack(page: Page, url: string, ask: () => Promise<void>) {
  let release: (() => Promise<void>) | undefined;
  await page.route(
    url,
    async (route) => {
      const response = await route.fetch();
      release = () => route.fulfill({ response });
    },
    { times: 1 },
  );
  await ask();
  await expect.poll(() => release, 'the server has answered').toBeDefined();
  return () => release?.();
}

/** Scrolls to something, and says where the mouse can take hold of it. */
export async function scrollToMiddleOf(element: Locator) {
  await element.evaluate((one) => {
    one.scrollIntoView({ block: 'center' });
  });
  const box = await element.boundingBox();
  if (!box) throw new Error(`${element.toString()} is not there.`);
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
}

/** Pulls at something with the mouse or a finger. */
export async function pull(page: Page, selector: string, dx: number, dy: number) {
  const { x, y } = await scrollToMiddleOf(page.locator(selector));
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + dx, y + dy, { steps: 5 });
  await page.mouse.up();
}

/**
 * Another window comes to the front while something is being dragged. Without a screen there is no front, so this does
 * what browsers do then.
 */
export async function loseMouse(dragged: Locator) {
  await dragged.evaluate((element) => {
    // This is the number of the mouse.
    element.releasePointerCapture(1);
  });
}
