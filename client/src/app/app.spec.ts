import { DOCUMENT, Injector, RESPONSE_INIT, runInInjectionContext } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { NavigationError } from '@angular/router';
import { answer, failure, find, provideApp, visit } from '../testing/app';
import { showErrorPage } from './app.routes';

describe('the app', () => {
  const setUp = (...providers: unknown[]) => {
    const response: ResponseInit = {};
    TestBed.configureTestingModule({
      providers: [provideApp(), { provide: RESPONSE_INIT, useValue: response }, providers],
    });
    return response;
  };

  it('has nothing at an unknown address, and says so with the right status', async () => {
    const response = setUp();
    const { page } = await visit('/no/such/page');
    expect(find(page, 'h1').textContent).toBe('There is nothing here');
    expect(response.status).toBe(404);
  });

  it('says that a post does not exist', async () => {
    const response = setUp();
    const opening = visit('/post/999');
    await answer('GET posts/999', { message: 'Not found.' }, 404);
    const { page } = await opening;
    expect(find(page, 'h1').textContent).toBe('There is nothing here');
    expect(response.status).toBe(404);
  });

  it('does not bother the API with addresses that cannot exist', async () => {
    const response = setUp();
    await visit('/post/seven');
    expect(response.status).toBe(404);
  });

  it('admits that it does not work while the API is down', async () => {
    const log = vi.spyOn(console, 'error').mockReturnValue();
    const response = setUp();
    const opening = visit('/post/7');
    await answer('GET posts/7', null, 502);
    const { page } = await opening;
    expect(find(page, 'h1').textContent).toBe('This did not work');
    expect(response.status).toBe(503);
    expect(log).toHaveBeenCalledWith('/post/7 could not be loaded.', expect.any(String));
  });

  it('leaves a page that it cannot load itself to the server', async () => {
    setUp();
    await visit('/login');
    const assign = vi.fn();
    const injector = Injector.create({
      parent: TestBed.inject(Injector),
      providers: [{ provide: DOCUMENT, useValue: { location: { assign } } }],
    });
    const error = new NavigationError(2, '/post/7', failure(502));
    expect(runInInjectionContext(injector, () => showErrorPage(error))).toBeUndefined();
    expect(assign).toHaveBeenCalledWith('/post/7');
  });
});
