import { TestBed } from '@angular/core/testing';
import { find } from '../../testing/app';
import { PRESETS, type Theme } from '../look/theme';
import { LookPanel } from './look-panel';

describe('LookPanel', () => {
  async function open(theme: Theme | null) {
    const fixture = TestBed.createComponent(LookPanel);
    fixture.componentRef.setInput('theme', theme);
    await fixture.whenStable();
    const panel = fixture.nativeElement as HTMLElement;
    const pressed = () =>
      [...panel.querySelectorAll('[aria-pressed=true]')].map(
        (button) => button.getAttribute('aria-label') ?? button.textContent.trim(),
      );
    const click = async (selector: string, text = '') => {
      find(panel, selector, text).click();
      await fixture.whenStable();
    };
    const current = () => fixture.componentInstance.theme();
    return { panel, pressed, click, theme: current, settle: () => fixture.whenStable() };
  }

  it('starts with the usual look', async () => {
    const { pressed } = await open(null);
    expect(pressed()).toEqual(['Pantoum', 'plain', 'blank', 'Usual', 'Usual', 'calm']);
  });

  it('offers presets, and the way back', async () => {
    const { click, pressed, theme } = await open(null);
    await click('.presets button', 'Bubblegum');
    expect(theme()).toEqual(PRESETS.find(({ name }) => name === 'Bubblegum')?.theme);
    expect(pressed()).toEqual(['Bubblegum', 'dots', 'blank', 'Poster', 'Round', '💗 hearts']);
    await click('.presets button', 'Pantoum');
    expect(theme()).toBeNull();
  });

  it('changes every detail', async () => {
    const { panel, click, pressed, theme, settle } = await open(null);
    await click('[aria-label=waves]');
    await click('.word', 'lined');
    await click('.word', 'snow');
    const [title, text] = panel.querySelectorAll<HTMLElement>('.word[style*="VT323"]');
    title?.click();
    text?.click();
    const page = find<HTMLInputElement>(panel, '[aria-label="Color of the page"]');
    page.value = '#123456';
    page.dispatchEvent(new Event('input'));
    await settle();
    expect(theme()).toEqual({
      page: '#123456',
      paper: '#ffffff',
      accent: '#5557a5',
      backdrop: 'waves',
      texture: 'lined',
      weather: 'snow',
      titleFont: 'pixel',
      font: 'pixel',
    });
    expect(pressed()).not.toContain('Pantoum');
  });

  it('knows a preset that comes back from the server without empty details', async () => {
    const preset = PRESETS[0];
    const { pressed } = await open(preset ? { ...preset.theme, weather: null } : null);
    expect(pressed()).toContain('Notebook');
  });
});
