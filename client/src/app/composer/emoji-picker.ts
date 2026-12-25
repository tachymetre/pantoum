import { Component, computed, type ElementRef, output, signal, viewChild } from '@angular/core';

/** A name, and a list of emoji with the words to find them. */
type Group = readonly [string, readonly (readonly [string, string])[]];

const RECENT = 'recent-emoji';
const ROW = 8;

@Component({
  selector: 'app-emoji-picker',
  template: `
    <input
      type="search"
      placeholder="Search"
      aria-label="Search for emoji"
      autocomplete="off"
      (input)="query.set($any($event.target).value)"
      (keydown.enter)="$event.preventDefault(); pickFirst()"
    />
    @if (!query()) {
      <div class="groups" role="group" aria-label="Groups">
        @for (group of groups(); track group[0]) {
          <button
            type="button"
            [attr.aria-label]="group[0]"
            [title]="group[0]"
            [attr.aria-pressed]="group === shown()"
            (click)="open(group[0])"
          >
            {{ group[1][0]?.[0] }}
          </button>
        }
      </div>
    }
    <div
      #grid
      class="grid"
      role="group"
      aria-label="Emoji"
      tabindex="-1"
      (click)="choose($event)"
      (keydown)="walk($event)"
    >
      @for (emoji of found(); track emoji[0]) {
        <button
          type="button"
          [attr.aria-label]="nameOf(emoji)"
          [title]="nameOf(emoji)"
          [tabIndex]="$first ? 0 : -1"
        >
          {{ emoji[0] }}
        </button>
      } @empty {
        @if (query()) {
          <p>There is no such emoji.</p>
        }
      }
    </div>
  `,
  styleUrl: './choices.css',
  styles: `
    :host {
      display: grid;
      grid-template-rows: auto auto 1fr;
      gap: 0.5rem;
      width: 20rem;
      max-width: 100%;
      height: 20rem;
    }

    input {
      width: 100%;
      height: 2.25rem;
      padding: 0 0.75rem;
      border: 1px solid var(--line);
      border-radius: 0.5rem;
      background: var(--page);
    }

    .groups {
      display: flex;
      justify-content: space-between;
      border-bottom: 1px solid var(--line);
    }

    .grid {
      display: grid;
      grid-template-columns: repeat(8, 1fr);
      align-content: start;
      overflow-y: auto;
      overscroll-behavior: contain;
      outline: none;
    }

    button {
      padding: 0.25rem 0;
      font-size: 1.375rem;
      line-height: 1.4;
    }

    .groups button {
      flex: 1;
      font-size: 1.125rem;
    }

    p {
      grid-column: 1 / -1;
      padding: 1rem;
      color: var(--ink-soft);
      text-align: center;
    }

    @media (width < 40rem) {
      :host {
        width: auto;
      }
    }
  `,
})
export class EmojiPicker {
  private readonly grid = viewChild.required<ElementRef<HTMLElement>>('grid');

  readonly pick = output<string>();

  /** They are as large as the rest of the editor, so they come when they are needed. */
  private readonly all = signal<readonly Group[]>([]);
  private readonly recent = signal(readRecent());
  private readonly chosen = signal<string | undefined>(undefined);

  protected readonly query = signal('');
  protected readonly groups = computed<readonly Group[]>(() => {
    const all = this.all();
    const texts = new Map(all.flatMap(([, list]) => list));
    const recent = this.recent().flatMap((emoji) => {
      const text = texts.get(emoji);
      return text ? [[emoji, text] as const] : [];
    });
    return recent.length > 0 ? [['Used lately', recent], ...all] : all;
  });
  protected readonly shown = computed(
    () => this.groups().find(([name]) => name === this.chosen()) ?? this.groups()[0],
  );
  protected readonly found = computed(() => {
    const query = this.query().trim().toLowerCase();
    if (!query) return this.shown()?.[1] ?? [];
    const words = query.split(/\s+/);
    const matches = this.all()
      .flatMap(([, list]) => list)
      .filter(([, text]) => words.every((word) => text.includes(word)));
    // What is called like that comes before what only has to do with it.
    const isCalled = ([, text]: readonly [string, string]) => text.startsWith(query);
    return [...matches.filter(isCalled), ...matches.filter((match) => !isCalled(match))].slice(
      0,
      10 * ROW,
    );
  });

  constructor() {
    void import('./emoji.json').then(({ default: groups }) => {
      this.all.set(groups as unknown as readonly Group[]);
    });
  }

  protected nameOf([, text]: readonly [string, string]): string {
    return text.split(',', 1)[0] ?? '';
  }

  protected open(group: string): void {
    this.chosen.set(group);
    this.grid().nativeElement.scrollTop = 0;
  }

  protected choose({ target }: Event): void {
    const button = (target as Element).closest('button');
    if (button) this.use(button.textContent.trim());
  }

  protected pickFirst(): void {
    const [first] = this.found();
    if (first) this.use(first[0]);
  }

  /** The arrow keys lead through the emoji, so that the tab key does not have to. */
  protected walk(event: KeyboardEvent): void {
    const steps: Record<string, number> = {
      ArrowRight: 1,
      ArrowLeft: -1,
      ArrowDown: ROW,
      ArrowUp: -ROW,
    };
    const step = steps[event.key];
    const buttons = [...this.grid().nativeElement.querySelectorAll('button')];
    const next = buttons[buttons.indexOf(event.target as HTMLButtonElement) + (step ?? 0)];
    if (!step || !next) return;
    event.preventDefault();
    next.focus();
  }

  private use(emoji: string): void {
    this.pick.emit(emoji);
    // They change places only when the picker opens the next time, so that nothing moves away below the pointer.
    const recent = [emoji, ...readRecent().filter((other) => other !== emoji)].slice(0, 3 * ROW);
    localStorage.setItem(RECENT, JSON.stringify(recent));
  }
}

function readRecent(): readonly string[] {
  try {
    return JSON.parse(localStorage.getItem(RECENT) ?? '[]') as readonly string[];
  } catch {
    return [];
  }
}
