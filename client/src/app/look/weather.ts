import { afterNextRender, Component, computed, input, signal } from '@angular/core';
import type { Weather } from './theme';

const COUNT = 18;
const CALM = 'calm';

/** What it is made of, and what to call it. */
const KINDS: Readonly<Record<Weather, readonly [name: string, ...shapes: string[]]>> = {
  snow: ['snow', '❄', '❅', '❆', '•'],
  petals: ['petals', '🌸', '🌸', '💮'],
  hearts: ['hearts', '💗', '💖', '💕'],
  stars: ['stars', '✦', '✧', '★'],
  bubbles: ['bubbles', '○', '◯', '◌'],
  confetti: ['confetti', '■', '●', '▲', '◆'],
};

const CONFETTI = ['#ef476f', '#ffd166', '#06d6a0', '#118ab2', '#c86bfa'];

/** A number from 0 to 1 that looks random, but is the same on the server and in the browser. */
function scatter(i: number, salt: number): number {
  let x = Math.imul(i + 1, 374761393) + Math.imul(salt, 668265263);
  x = Math.imul(x ^ (x >>> 13), 1274126177);
  return ((x ^ (x >>> 16)) >>> 0) / 2 ** 32;
}

/**
 * Lets something fall from the sky behind the paper. It is made of a handful of characters that are only moved, which is
 * the work of the graphics chip. So scrolling and reading stay smooth.
 */
@Component({
  selector: 'app-weather',
  template: `
    @if (!isCalm()) {
      <div class="sky" [class]="kind()" aria-hidden="true">
        @for (flake of flakes(); track $index) {
          <i [style]="flake.style">{{ flake.shape }}</i>
        }
      </div>
    }
    <button type="button" (click)="toggle()">
      {{ isCalm() ? 'Bring back the' : 'Stop the' }} {{ name() }}
    </button>
  `,
  styleUrl: './weather.css',
})
export class WeatherLayer {
  readonly kind = input.required<Weather>();

  /** Some people cannot concentrate while things move, and some get sick. */
  protected readonly isCalm = signal(false);
  protected readonly name = computed(() => KINDS[this.kind()][0]);
  protected readonly flakes = computed(() => {
    const [, ...shapes] = KINDS[this.kind()];
    return Array.from({ length: COUNT }, (_, i) => {
      const duration = 9 + scatter(i, 1) * 12;
      const style = {
        left: `${((i + scatter(i, 2)) * 100) / COUNT}%`,
        'font-size': `${0.9 + scatter(i, 3) * 1.4}rem`,
        'animation-duration': `${duration}s`,
        // They have been falling for a while when the page opens.
        'animation-delay': `-${scatter(i, 4) * duration}s`,
        '--height': `${scatter(i, 5) * 95}vh`,
        '--sway': `${scatter(i, 6) * 16 - 8}vw`,
        '--spin': `${scatter(i, 7) * 720 - 360}deg`,
        '--confetti': CONFETTI[i % CONFETTI.length] ?? '',
      };
      return { shape: shapes[i % shapes.length], style };
    });
  });

  constructor() {
    afterNextRender(() => {
      this.isCalm.set(localStorage.getItem(CALM) !== null);
    });
  }

  protected toggle(): void {
    this.isCalm.update((isCalm) => !isCalm);
    if (this.isCalm()) localStorage.setItem(CALM, 'yes');
    else localStorage.removeItem(CALM);
  }
}
