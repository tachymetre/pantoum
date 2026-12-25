import { HttpClient } from '@angular/common/http';
import { HttpTestingController } from '@angular/common/http/testing';
import { makeStateKey, PLATFORM_ID, REQUEST, TransferState } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';
import { answer, logIn, provideApp } from '../../testing/app';
import { SANDRA } from '../../testing/data';
import { Session } from './session';

const SESSION = makeStateKey<object>('session');

describe('Session', () => {
  const setUp = (...providers: unknown[]) => {
    TestBed.configureTestingModule({ providers: [provideApp(), providers] });
    return TestBed.inject(Session);
  };
  const onServer = (cookie?: string) => [
    { provide: PLATFORM_ID, useValue: 'server' },
    {
      provide: REQUEST,
      useValue: new Request('http://localhost/', { headers: cookie ? { cookie } : {} }),
    },
  ];

  afterEach(() => TestBed.inject(HttpTestingController).verify());

  it('asks the API on behalf of visitors with cookies, and tells the browser', async () => {
    const session = setUp(onServer('session=abc'));
    const done = session.restore();
    await answer('GET session', { user: SANDRA, news: 2 });
    await done;
    expect(session.user()).toEqual(SANDRA);
    expect(TestBed.inject(TransferState).get(SESSION, {})).toEqual({ user: SANDRA, news: 2 });
  });

  it('knows a guest by the lack of cookies', async () => {
    const session = setUp(onServer());
    await session.restore();
    expect(session.user()).toBeNull();
    expect(TestBed.inject(TransferState).hasKey(SESSION)).toBe(true);
  });

  it('takes over what the server knows', async () => {
    const session = setUp();
    TestBed.inject(TransferState).set(SESSION, { user: SANDRA, news: 1 });
    await session.restore();
    expect(session.user()).toEqual(SANDRA);
  });

  it('asks the API in the browser if the page did not come from the server', async () => {
    const session = setUp();
    const done = session.restore();
    await answer('GET session', { user: SANDRA });
    await done;
    expect(session.user()).toEqual(SANDRA);
  });

  it('treats everybody as a guest while the API is down', async () => {
    const session = setUp(onServer('session=abc'));
    const done = session.restore();
    await answer('GET session', null, 502);
    await done;
    expect(session.user()).toBeNull();
  });

  it('can be asked again, but does not end when nobody answers', async () => {
    const session = setUp();
    await logIn(SANDRA);
    let done = session.refresh();
    await answer('GET session', { user: SANDRA, news: 3 });
    await done;
    expect(session.news()).toBe(3);

    done = session.refresh();
    await answer('GET session', null, 502);
    await done;
    expect(session.user()).toEqual(SANDRA);
    expect(session.news()).toBe(3);
  });

  it('ends when the user logs out', async () => {
    const session = setUp();
    await logIn(SANDRA);
    const done = session.logOut();
    await answer('DELETE session', null, 204);
    await done;
    expect(session.user()).toBeNull();
  });

  it('ends when the server says so, whatever was asked', async () => {
    const session = setUp();
    await logIn(SANDRA);
    const sent = firstValueFrom(TestBed.inject(HttpClient).put('/api/v1/posts/7/like', null));
    const failed = expect(sent).rejects.toMatchObject({ status: 401 });
    await answer('PUT posts/7/like', null, 401);
    await failed;
    expect(session.user()).toBeNull();
  });
});
