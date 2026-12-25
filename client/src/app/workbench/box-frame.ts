import { Component, computed, inject, input, output } from '@angular/core';
import type { Profile } from '../api/types';
import { BoxView } from '../boxes/box-view';
import { editorIcons } from '../composer/editor-icons';
import { Icon } from '../ui/icon';
import { icons } from '../ui/icons';
import type { Column, Item } from './arrangement';
import { BoxForm } from './box-form';
import { benchIcons, kindIcons } from './icons';
import { isBlank, nameOf, neat } from './kinds';
import { Workbench } from './workbench';

/** A box on the workbench, with all that is needed to move, change and remove it. */
@Component({
  selector: 'app-box-frame',
  imports: [BoxForm, BoxView, Icon],
  template: `
    @let id = item().id;
    <div class="strip">
      <button
        type="button"
        class="name handle"
        title="Drag it, click it, or use the arrow keys"
        [attr.popovertarget]="'moves-' + id"
        [attr.aria-label]="'Move ' + name()"
        (pointerdown)="grab($event)"
        (keydown.arrowUp)="$event.preventDefault(); stepped.emit(-1)"
        (keydown.arrowDown)="$event.preventDefault(); stepped.emit(1)"
        (keydown.arrowLeft)="$event.preventDefault(); crossed.emit('side')"
        (keydown.arrowRight)="$event.preventDefault(); crossed.emit('main')"
      >
        <app-icon class="grip" [path]="icons.grip" />
        <app-icon class="kind" [path]="kindIcons[box().kind]" />
        <span>{{ name() }}</span>
      </button>
      <button
        type="button"
        title="Change"
        [attr.aria-label]="'Change ' + name()"
        [attr.aria-expanded]="isOpen()"
        (click)="bench.edit(isOpen() ? null : id)"
      >
        <app-icon [path]="icons.pen" />
      </button>
      @if (box().kind !== 'stories') {
        <button
          type="button"
          title="Remove"
          [attr.aria-label]="'Remove ' + name()"
          (click)="removed.emit()"
        >
          <app-icon [path]="icons.trash" />
        </button>
      }
    </div>
    <div #moves class="moves" popover [id]="'moves-' + id">
      <button type="button" (click)="moves.hidePopover(); stepped.emit(-1)">
        <app-icon [path]="icons.up" /> Move up
      </button>
      <button type="button" (click)="moves.hidePopover(); stepped.emit(1)">
        <app-icon [path]="icons.down" /> Move down
      </button>
      <button type="button" (click)="moves.hidePopover(); crossed.emit(otherColumn())">
        <app-icon [path]="icons.across" /> To the {{ otherColumn() }} column
      </button>
    </div>
    @if (isOpen()) {
      <app-box-form class="form" [item]="item()" />
    }
    <!-- This is what visitors see. Nobody wants to like, play or write anything here. -->
    <div inert>
      @if (box().kind === 'stories') {
        <p class="stand-in">Your stories</p>
      } @else if (isBlank(box())) {
        <p class="stand-in">This box is still empty.</p>
      } @else {
        <app-box [box]="box()" [profile]="profile()" />
      }
    </div>
  `,
  styleUrls: ['./frame.css', './box-frame.css'],
  host: { '[attr.data-box]': 'item().id' },
})
export class BoxFrame {
  protected readonly bench = inject(Workbench);

  readonly item = input.required<Item>();
  readonly column = input.required<Column>();
  readonly profile = input.required<Profile>();
  readonly grabbed = output<PointerEvent>();
  readonly stepped = output<-1 | 1>();
  readonly crossed = output<Column>();
  readonly removed = output();

  protected readonly icons = { ...icons, ...editorIcons, ...benchIcons };
  protected readonly kindIcons = kindIcons;
  protected readonly isBlank = isBlank;
  protected readonly box = computed(() => neat(this.item().box));
  protected readonly name = computed(() => nameOf(this.box()));
  protected readonly isOpen = computed(() => this.bench.open() === this.item().id);
  protected readonly otherColumn = computed(() => (this.column() === 'side' ? 'main' : 'side'));

  /** A finger on the name scrolls the page, as it does everywhere else. */
  protected grab(event: PointerEvent): void {
    const isOnGrip = (event.target as Element).closest('.grip') !== null;
    if (event.pointerType !== 'touch' || isOnGrip) this.grabbed.emit(event);
  }
}
