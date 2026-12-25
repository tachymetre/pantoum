import {
  afterNextRender,
  afterRenderEffect,
  Component,
  effect,
  ElementRef,
  inject,
  Injector,
  input,
  signal,
  untracked,
} from '@angular/core';
import type { Profile } from '../api/types';
import { type Corner, cornersOf, followPointer, glide } from '../ui/dragging';
import { COLUMNS, find } from './arrangement';
import { BoxDrag, type DropLine } from './box-drag';
import { BoxFrame } from './box-frame';
import { nameOf } from './kinds';
import { Workbench } from './workbench';

/** Both columns of a page. Their boxes move with the mouse, with a finger, or with the arrow keys. */
@Component({
  selector: 'app-desk',
  imports: [BoxFrame],
  template: `
    @for (column of columns; track column) {
      <div
        class="column"
        role="group"
        [attr.data-column]="column"
        [attr.aria-label]="column === 'side' ? 'Side column' : 'Main column'"
      >
        @for (item of bench.arrangement()[column]; track item.id) {
          <app-box-frame
            [class.is-lifted]="item.id === lifted()"
            [item]="item"
            [column]="column"
            [profile]="profile()"
            (grabbed)="grab($event, item.id)"
            (stepped)="bench.step(item.id, $event); arrive(item.id)"
            (crossed)="bench.cross(item.id, $event); arrive(item.id)"
            (removed)="remove(item.id)"
          />
        } @empty {
          <p>There is room for more boxes.</p>
        }
      </div>
    }
    @if (line(); as line) {
      <div
        class="line"
        [style.left.px]="line.left"
        [style.top.px]="line.top"
        [style.width.px]="line.width"
      ></div>
    }
    <div class="visually-hidden" role="status">{{ said() }}</div>
  `,
  styleUrl: './desk.css',
})
export class Desk {
  private readonly desk = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly injector = inject(Injector);
  /** Where a box was dropped. It does not glide from where it had been, but from there. */
  private dropped?: readonly [id: number, corner: Corner];

  protected readonly bench = inject(Workbench);

  readonly profile = input.required<Profile>();

  protected readonly columns = COLUMNS;
  protected readonly lifted = signal<number | null>(null);
  protected readonly line = signal<DropLine | null>(null);
  protected readonly said = signal('');

  constructor() {
    afterNextRender(() => {
      let before: ReadonlyMap<unknown, Corner> = new Map();
      const watch = () => [this.bench.arrangement(), this.bench.open()];
      // This runs before anything on the page changes, ...
      effect(
        () => {
          watch();
          before = untracked(() => new Map([...cornersOf(this.boxes()), ...this.takeDropped()]));
        },
        { injector: this.injector },
      );
      // ... and this runs afterwards.
      afterRenderEffect(
        () => {
          watch();
          glide(this.boxes(), before);
        },
        { injector: this.injector },
      );
    });
  }

  protected grab(event: PointerEvent, id: number): void {
    const box = this.boxes().get(id);
    if (!box) return;
    followPointer(event, () => {
      this.lifted.set(id);
      const drag = new BoxDrag(this.desk, box, event, (line) => {
        this.line.set(line);
      });
      return {
        move: (x, y) => {
          drag.move(x, y);
        },
        end: (isDropped) => {
          const { corner, place } = drag;
          drag.end();
          this.lifted.set(null);
          this.line.set(null);
          const before = this.bench.arrangement();
          if (isDropped && place) this.bench.move(id, place);
          if (this.bench.arrangement() === before) {
            // Back to where it came from
            glide(new Map([[id, box]]), new Map([[id, corner]]));
          } else {
            this.dropped = [id, corner];
            this.tell(id);
          }
        },
      };
    });
  }

  /** After a box has moved without the pointer, it still has the focus. */
  protected arrive(id: number): void {
    this.tell(id);
    this.focus(id);
  }

  protected remove(id: number): void {
    const { side, main } = this.bench.arrangement();
    const all = [...side, ...main];
    const index = all.findIndex((item) => item.id === id);
    const neighbour = all[index + 1] ?? all[index - 1];
    const item = all[index];
    this.bench.remove(id);
    if (item) this.said.set(`${nameOf(item.box)} is gone.`);
    if (neighbour) this.focus(neighbour.id);
  }

  private tell(id: number): void {
    const arrangement = this.bench.arrangement();
    const { column, index, item } = find(arrangement, id);
    this.said.set(
      `${nameOf(item.box)}: number ${index + 1} of ${arrangement[column].length} in the ${column} column.`,
    );
  }

  private focus(id: number): void {
    afterNextRender(
      {
        // Before it glides, or the page would scroll to where it was.
        write: () => {
          this.boxes().get(id)?.querySelector<HTMLElement>('.handle')?.focus();
        },
      },
      { injector: this.injector },
    );
  }

  private boxes(): Map<number, HTMLElement> {
    const boxes = this.desk.querySelectorAll<HTMLElement>('[data-box]');
    return new Map([...boxes].map((box) => [Number(box.dataset['box']), box]));
  }

  private takeDropped(): (readonly [number, Corner])[] {
    const { dropped } = this;
    this.dropped = undefined;
    return dropped ? [dropped] : [];
  }
}
