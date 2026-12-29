import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { firstValueFrom, of } from 'rxjs';
import { provideApp } from '../../testing/app';
import { Players } from './players';

describe('Players', () => {
  beforeEach(() => TestBed.configureTestingModule({ providers: provideApp() }));

  it('are loaded once', async () => {
    const players = TestBed.inject(Players);
    expect(players.kit()).toBeUndefined();
    const [first, second] = await Promise.all([players.load(), players.load()]);
    expect(first).toBe(second);
    expect(players.kit()).toBe(first);
  });

  it('get another chance if the connection was lost', async () => {
    const players = TestBed.inject(Players);
    const unpack = vi.spyOn(players as unknown as { unpack: () => Promise<unknown> }, 'unpack');
    unpack.mockRejectedValueOnce(new Error('offline'));
    await expect(players.load()).rejects.toThrow('offline');
    expect(await players.load()).toBe(players.kit());
  });

  describe('hold back a page', () => {
    const open = (page: string, hasNavigated: boolean) => {
      const players = TestBed.inject(Players);
      TestBed.inject(Router).navigated = hasNavigated;
      return firstValueFrom(of(page).pipe(players.loadFor((page) => page === 'loud')));
    };

    it('that needs them', async () => {
      expect(await open('loud', true)).toBe('loud');
      expect(TestBed.inject(Players).kit()).toBeDefined();
    });

    it('but no other one', async () => {
      expect(await open('silent', true)).toBe('silent');
      expect(TestBed.inject(Players).kit()).toBeUndefined();
    });

    it('and not the first one, which has come from the server', async () => {
      expect(await open('loud', false)).toBe('loud');
      expect(TestBed.inject(Players).kit()).toBeUndefined();
    });
  });
});
