import { HttpBackend, HttpClient, provideHttpClient } from '@angular/common/http';
import { PLATFORM_ID, REQUEST } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';
import { ServerBackend } from './server-backend';

describe('ServerBackend', () => {
  it('asks the API directly, in the name of the visitor', async () => {
    const fetch = vi.fn<typeof globalThis.fetch>(() =>
      Promise.resolve(Response.json({ ok: true })),
    );
    vi.stubGlobal('fetch', fetch);
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        { provide: PLATFORM_ID, useValue: 'server' },
        { provide: HttpBackend, useExisting: ServerBackend },
        {
          provide: REQUEST,
          useValue: new Request('http://localhost/', { headers: { cookie: 'session=abc' } }),
        },
      ],
    });
    const url = 'http://localhost/api/v1/posts?tag=travel';
    expect(await firstValueFrom(TestBed.inject(HttpClient).get(url))).toEqual({ ok: true });

    const [address, options] = fetch.mock.calls[0] ?? [];
    expect(address).toBe('http://127.0.0.1:8000/api/v1/posts?tag=travel');
    expect(new Headers(options?.headers).get('cookie')).toBe('session=abc');
    vi.unstubAllGlobals();
  });
});
