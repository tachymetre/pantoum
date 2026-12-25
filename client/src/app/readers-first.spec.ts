import { TestBed } from '@angular/core/testing';
import { firstValueFrom, of } from 'rxjs';
import { ReadersFirst } from './readers-first';
import { routes } from './app.routes';

describe('ReadersFirst', () => {
  it('loads the pages for readers in advance, but not the editor', async () => {
    const strategy = TestBed.inject(ReadersFirst);
    const loaded: (string | undefined)[] = [];
    for (const route of routes) {
      const load = () => of(loaded.push(route.path ?? route.matcher?.name));
      await firstValueFrom(strategy.preload(route, load), { defaultValue: 0 });
    }
    expect(loaded).toEqual(['', 'post/:id', 'matchProfile']);
  });
});
