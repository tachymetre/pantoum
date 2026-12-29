import { test as base, expect, type Page } from '@playwright/test';

export { expect };

interface Fixtures {
  /** Which messages in the console are part of a test. */
  allowedErrors: RegExp;
}

/** When Playwright records a trace, it tries to read pictures that were not sent yet. Our security policy forbids that. */
const FROM_PLAYWRIGHT = "Connecting to 'blob:";

/** A test fails if anything goes wrong on the page, even if nobody would see it. */
export const test = base.extend<Fixtures>({
  allowedErrors: [/^$/, { option: true }],

  page: async ({ page, allowedErrors }, use) => {
    const problems: string[] = [];
    page.on('pageerror', (error) => problems.push(error.message));
    page.on('console', (message) => {
      if (message.type() === 'error' || message.type() === 'warning') problems.push(message.text());
    });
    await use(page);
    const isExpected = (text: string) =>
      allowedErrors.test(text) || text.startsWith(FROM_PLAYWRIGHT);
    expect(problems.filter((problem) => !isExpected(problem))).toEqual([]);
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

/** Pulls at something with the mouse or a finger. */
export async function pull(page: Page, selector: string, dx: number, dy: number) {
  await page.locator(selector).evaluate((grip) => {
    grip.scrollIntoView({ block: 'center' });
  });
  const box = await page.locator(selector).boundingBox();
  if (!box) throw new Error(`${selector} is not there.`);
  const [x, y] = [box.x + box.width / 2, box.y + box.height / 2];
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + dx, y + dy, { steps: 5 });
  await page.mouse.up();
}
