import { Component, computed, inject, model } from '@angular/core';
import { Backdrop as BackdropLayer } from '../look/backdrop';
import { Fonts } from '../look/fonts';
import { Paper } from '../look/paper';
import { fontFamily } from '../look/styles';
import {
  BACKDROPS,
  type Font,
  FONTS,
  type Preset,
  PRESETS,
  TEXTURES,
  type Theme,
  WEATHERS,
} from '../look/theme';

/** Where to start when somebody changes a detail of the usual look. */
const USUAL: Theme = { page: '#f6f6f9', paper: '#ffffff', accent: '#5557a5' };

const WEATHER_SIGNS = {
  snow: '❄️',
  petals: '🌸',
  hearts: '💗',
  stars: '✨',
  bubbles: '🫧',
  confetti: '🎉',
} as const;

/** Changes how the whole story looks: a preset with one click, or every detail. */
@Component({
  selector: 'app-look-panel',
  imports: [BackdropLayer, Paper],
  templateUrl: './look-panel.html',
  styleUrls: ['./choices.css', './look-panel.css'],
})
export class LookPanel {
  readonly theme = model.required<Theme | null>();

  protected readonly presets = PRESETS;
  protected readonly backdrops = BACKDROPS;
  protected readonly textures = TEXTURES;
  protected readonly weathers = WEATHERS;
  protected readonly signs = WEATHER_SIGNS;
  protected readonly fonts = Object.entries(FONTS) as readonly (readonly [Font, string])[];
  protected readonly fontFamily = fontFamily;
  protected readonly current = computed(() => this.theme() ?? USUAL);
  protected readonly fontKinds = [
    { part: 'titleFont', name: 'Font of the headings' },
    { part: 'font', name: 'Font of the text' },
  ] as const;

  constructor() {
    const fonts = inject(Fonts);
    // All of them, because the names are samples.
    for (const [font] of this.fonts) fonts.load(font);
  }

  protected isCurrent({ theme }: Preset): boolean {
    const current = this.theme();
    return current !== null && JSON.stringify(sorted(current)) === JSON.stringify(sorted(theme));
  }

  protected change(change: Partial<Theme>): void {
    this.theme.set({ ...this.current(), ...change });
  }

  protected setFont(part: 'font' | 'titleFont', font: Font | null): void {
    this.change({ [part]: font });
  }

  protected valueOf(event: Event): string {
    return (event.target as HTMLInputElement).value;
  }
}

/** Two themes are the same if they only differ in what they leave out. */
function sorted(theme: Theme): [string, string][] {
  return Object.entries(theme)
    .filter((entry): entry is [string, string] => Boolean(entry[1]))
    .sort(([a], [b]) => a.localeCompare(b));
}
