import { HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import type { Router } from '@angular/router';
import { answer, fill, find, logIn, provideApp, request, visit } from '../../testing/app';
import { SANDRA } from '../../testing/data';
import { Session } from '../session/session';

describe('the account pages', () => {
  beforeEach(() => TestBed.configureTestingModule({ providers: provideApp() }));
  afterEach(() => TestBed.inject(HttpTestingController).verify());

  const submit = (page: Element) => {
    find<HTMLButtonElement>(page, 'form:not([role]) button[type=submit]').click();
  };
  const errors = (page: Element) =>
    [...page.querySelectorAll('.error')].map(({ textContent }) => textContent);
  const watch = (router: Router) => vi.spyOn(router, 'navigateByUrl').mockResolvedValue(true);

  describe('to log in', () => {
    it('lead back to where the visitor wanted to go', async () => {
      const { page, router } = await visit('/login?next=%2Fpost%2F7');
      const navigate = watch(router);
      fill(page, '#email', 'sandra@example.com');
      fill(page, '#password', 'secret');
      submit(page);
      const sent = await answer('POST session', { user: SANDRA });
      expect(sent.request.body).toEqual({
        email: 'sandra@example.com',
        password: 'secret',
        remember: false,
      });
      await vi.waitFor(() =>
        expect(navigate).toHaveBeenCalledWith('/post/7', { replaceUrl: true }),
      );
      expect(TestBed.inject(Session).user()).toEqual(SANDRA);
    });

    it('do not complain before the visitor has had a chance', async () => {
      const { page, settle } = await visit('/login');
      expect(errors(page)).toEqual([]);
      submit(page);
      await settle();
      expect(errors(page)).toEqual([
        'Please enter your email address.',
        'Please enter your password.',
      ]);
      expect(document.activeElement?.id).toBe('email');
      const email = find(page, '#email');
      expect(email.getAttribute('aria-invalid')).toBe('true');
      expect(email.getAttribute('aria-describedby')).toBe('email-error');
      expect(find(page, '#email-error').textContent).toBe('Please enter your email address.');
    });

    it('show what the server thinks of it, until the visitor changes something', async () => {
      const { page, settle } = await visit('/login');
      fill(page, '#email', 'sandra@example.com');
      fill(page, '#password', 'wrong');
      submit(page);
      const message = 'These credentials do not match our records.';
      await answer('POST session', { message, errors: { email: [message] } }, 422);
      await vi.waitFor(() => expect(errors(page)).toEqual([message]));

      fill(page, '#email', 'jonas@example.com');
      await settle();
      expect(errors(page)).toEqual([]);
    });

    it('say so when the server does not answer', async () => {
      const { page } = await visit('/login');
      fill(page, '#email', 'sandra@example.com');
      fill(page, '#password', 'secret');
      submit(page);
      await answer('POST session', null, 502);
      await vi.waitFor(() =>
        expect(errors(page)).toEqual([
          'Pantoum cannot be reached right now. Please try again in a moment.',
        ]),
      );
    });

    it('send only once, however often the visitor clicks', async () => {
      const { page, settle } = await visit('/login');
      fill(page, '#email', 'sandra@example.com');
      fill(page, '#password', 'secret');
      submit(page);
      submit(page);
      await settle();
      submit(page);
      (await request('POST session')).flush(null, { status: 429, statusText: 'Slow down' });
      await vi.waitFor(() => expect(errors(page)).toHaveLength(1));
    });
  });

  describe('to sign up', () => {
    it('create an account', async () => {
      const { page, router } = await visit('/register');
      const navigate = watch(router);
      fill(page, '#name', 'Ngọc Trần');
      fill(page, '#email', 'ngoc@example.com');
      fill(page, '#password', 'mật khẩu');
      submit(page);
      const user = { ...SANDRA, name: 'Ngọc Trần' };
      const sent = await answer('POST users', { user }, 201);
      expect(sent.request.body).toEqual({
        name: 'Ngọc Trần',
        email: 'ngoc@example.com',
        password: 'mật khẩu',
      });
      await vi.waitFor(() => expect(navigate).toHaveBeenCalledWith('/', { replaceUrl: true }));
      expect(TestBed.inject(Session).user()).toEqual(user);
    });

    it('check what can be checked at once', async () => {
      const { page, settle } = await visit('/register');
      fill(page, '#name', 'x'.repeat(51));
      fill(page, '#email', 'ngoc');
      fill(page, '#password', '1234567');
      await settle();
      expect(errors(page)).toEqual([
        'Please use at most 50 characters.',
        'This does not look like an email address.',
        'Please use at least 8 characters.',
      ]);
    });
  });

  it('are not for people who are logged in', async () => {
    await logIn(SANDRA);
    const { router } = await visit('/login', {
      'GET posts': { posts: [], next: null },
      'GET highlights': { tags: [], posts: [], blasts: [] },
    });
    expect(router.url).toBe('/');
  });
});
