import { HttpErrorResponse, provideHttpClient, withInterceptors } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
  type TestRequest,
} from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import {
  provideRouter,
  Router,
  withComponentInputBinding,
  withNavigationErrorHandler,
  withRouterConfig,
} from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { csrfRetry } from '../app/api/csrf-retry';
import type { Author } from '../app/api/types';
import { routes, showErrorPage } from '../app/app.routes';
import { noticeExpiry } from '../app/session/notice-expiry';
import { Session } from '../app/session/session';

export function provideApp() {
  return [
    provideHttpClient(withInterceptors([csrfRetry, noticeExpiry])),
    provideHttpClientTesting(),
    provideRouter(
      routes,
      withComponentInputBinding(),
      withNavigationErrorHandler(showErrorPage),
      withRouterConfig({ resolveNavigationPromiseOnError: true }),
    ),
  ];
}

/** Waits until the app sends a certain request, such as `GET posts/7`. The path is relative to the API. */
export async function request(what: string): Promise<TestRequest> {
  const [method, path] = what.split(' ');
  const api = TestBed.inject(HttpTestingController);
  return vi.waitFor(() =>
    api.expectOne(
      (sent) => sent.method === method && sent.urlWithParams === `/api/v1/${path}`,
      what,
    ),
  );
}

export async function answer(
  what: string,
  body: object | null,
  status = 200,
): Promise<TestRequest> {
  const sent = await request(what);
  sent.flush(body, { status, statusText: `Status ${status}` });
  return sent;
}

export function failure(status: number, error: unknown = null): HttpErrorResponse {
  return new HttpErrorResponse({ status, error });
}

/** Logs somebody in, without telling the API. */
export async function logIn(user: Author): Promise<void> {
  const done = TestBed.inject(Session).logIn({ email: '', password: '', remember: false });
  await answer('POST session', { user, news: 0 });
  await done;
}

/** Opens a page of the app. The answers are for the requests that it has to wait for. */
export async function visit(url: string, answers: Record<string, object> = {}) {
  const harness = await RouterTestingHarness.create();
  const done = harness.navigateByUrl(url);
  for (const [what, body] of Object.entries(answers)) await answer(what, body);
  await done;
  await harness.fixture.whenStable();
  const page = harness.routeNativeElement;
  if (!page) throw new Error(`There is no page at ${url}`);
  return {
    harness,
    page,
    router: TestBed.inject(Router),
    settle: () => harness.fixture.whenStable(),
  };
}

/** Finds an element by what it says. */
// eslint-disable-next-line @typescript-eslint/no-unnecessary-type-parameters -- It works like `querySelector`.
export function find<T extends HTMLElement = HTMLElement>(
  root: ParentNode,
  selector: string,
  text: RegExp | string = '',
): T {
  const matches = [...root.querySelectorAll<T>(selector)].filter((element) => {
    const content = element.textContent.replace(/\s+/g, ' ').trim();
    return typeof text === 'string' ? content.includes(text) : text.test(content);
  });
  if (matches.length !== 1 || !matches[0]) {
    throw new Error(`Found ${matches.length} times: ${selector} with “${text}”`);
  }
  return matches[0];
}

export function fill(root: ParentNode, selector: string, value: string): void {
  const field = find<HTMLInputElement | HTMLTextAreaElement>(root, selector);
  field.value = value;
  field.dispatchEvent(new Event('input', { bubbles: true }));
  field.dispatchEvent(new Event('blur'));
}
