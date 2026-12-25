import { existsSync } from 'node:fs';
import { TestBed } from '@angular/core/testing';
import { FONT_FACES } from './font-faces';
import { Fonts } from './fonts';
import { Backdrop } from './backdrop';
import { FONTS, PRESETS } from './theme';
import { WeatherLayer } from './weather';

const loaded = () => [...document.head.querySelectorAll('style[id^=font-]')].map(({ id }) => id);

describe('fonts', () => {
  beforeEach(() => {
    for (const style of document.head.querySelectorAll('style[id^=font-]')) style.remove();
  });

  it('are loaded once, when somebody needs them', () => {
    const fonts = TestBed.inject(Fonts);
    fonts.loadFor(null);
    expect(loaded()).toEqual([]);
    fonts.loadFor({
      page: '#fff',
      paper: '#fff',
      accent: '#000',
      font: 'lora',
      titleFont: 'pixel',
    });
    fonts.load('lora');
    expect(loaded()).toEqual(['font-lora', 'font-pixel']);
    expect([...fonts.loaded()]).toEqual(['lora', 'pixel']);
  });

  it('may have come from the server', () => {
    const style = document.createElement('style');
    style.id = 'font-round';
    document.head.append(style);
    const fonts = TestBed.inject(Fonts);
    expect([...fonts.loaded()]).toEqual(['round']);
    fonts.load('round');
    expect(loaded()).toEqual(['font-round']);
  });

  it('all have a name, and files that exist', () => {
    expect(Object.keys(FONTS)).toEqual(Object.keys(FONT_FACES));
    for (const { css } of Object.values(FONT_FACES)) {
      const files = [...css.matchAll(/url\((\/fonts\/[^)]+)\)/g)].map(([, file]) => file ?? '');
      expect(files).toHaveLength(3);
      for (const file of files) expect(existsSync(`public${file}`), file).toBe(true);
    }
  });

  it('wait on cards until somebody comes close', async () => {
    let come: (() => void) | undefined;
    vi.stubGlobal(
      'IntersectionObserver',
      class {
        constructor(callback: (entries: object[]) => void) {
          come = () => {
            callback([{ isIntersecting: true }]);
          };
        }
        observe = vi.fn();
        disconnect = vi.fn();
      },
    );
    const fixture = TestBed.createComponent(Backdrop);
    fixture.componentRef.setInput('theme', PRESETS[0]?.theme);
    fixture.componentRef.setInput('isLazy', true);
    await fixture.whenStable();
    expect(loaded()).toEqual([]);
    come?.();
    expect(loaded()).toEqual(['font-hand']);
    vi.unstubAllGlobals();
  });
});

describe('the weather', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  async function look() {
    const fixture = TestBed.createComponent(WeatherLayer);
    fixture.componentRef.setInput('kind', 'snow');
    await fixture.whenStable();
    const element = fixture.nativeElement as HTMLElement;
    const flakes = () => [...element.querySelectorAll('i')].map((flake) => flake.outerHTML);
    return { flakes, button: element.querySelector('button'), settle: () => fixture.whenStable() };
  }

  it('is the same on the server and in the browser', async () => {
    const [first, second] = [await look(), await look()];
    expect(first.flakes()).toHaveLength(18);
    expect(first.flakes()).toEqual(second.flakes());
  });

  it('is spread all over the sky', async () => {
    const { flakes } = await look();
    const delays = flakes().map((flake) => {
      const [, delay, duration] =
        /delay: -([\d.]+)s; animation-duration: ([\d.]+)s/.exec(flake) ?? [];
      return Number(delay) / Number(duration);
    });
    for (const [from, to] of [
      [0, 1 / 3],
      [1 / 3, 2 / 3],
      [2 / 3, 1],
    ] as const) {
      expect(delays.filter((delay) => delay >= from && delay < to).length).toBeGreaterThan(1);
    }
  });

  it('stops for good when somebody does not like it', async () => {
    const { flakes, button, settle } = await look();
    expect(button?.textContent.trim()).toBe('Stop the snow');
    button?.click();
    await settle();
    expect(flakes()).toEqual([]);

    const later = await look();
    await later.settle();
    expect(later.flakes()).toEqual([]);
    expect(later.button?.textContent.trim()).toBe('Bring back the snow');
    later.button?.click();
    await later.settle();
    expect(later.flakes()).toHaveLength(18);
  });
});
