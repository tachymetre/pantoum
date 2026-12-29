import { NgTemplateOutlet } from '@angular/common';
import {
  Component,
  computed,
  contentChild,
  type ElementRef,
  input,
  output,
  signal,
  TemplateRef,
  viewChild,
} from '@angular/core';
import { Icon } from '../ui/icon';
import { editorIcons } from './editor-icons';

/** A button of the toolbar that opens a panel. What is inside comes as a template, so it is only made when needed. */
@Component({
  selector: 'app-tool-menu',
  imports: [Icon, NgTemplateOutlet],
  template: `
    <button
      type="button"
      class="tool"
      [attr.popovertarget]="'menu-' + name()"
      [attr.aria-label]="fullLabel()"
      [title]="label()"
      [class.is-on]="isOn()"
      [disabled]="disabled()"
    >
      @if (icon(); as icon) {
        <app-icon [path]="icon" />
      }
      @if (text(); as text) {
        <span class="text">{{ text }}</span>
      }
      <app-icon class="more" [path]="icons.more" />
    </button>
    <div
      #panel
      popover
      class="panel"
      role="group"
      [id]="'menu-' + name()"
      [attr.aria-label]="label()"
      (toggle)="follow($event)"
    >
      @if (isOpen()) {
        <ng-container [ngTemplateOutlet]="content()" />
      }
    </div>
  `,
  styleUrl: './tool-menu.css',
})
export class ToolMenu {
  private readonly panel = viewChild.required<ElementRef<HTMLElement>>('panel');

  readonly name = input.required<string>();
  readonly label = input.required<string>();
  readonly icon = input<string>();
  readonly text = input<string>();
  readonly isOn = input(false);
  readonly disabled = input(false);
  readonly closed = output();

  protected readonly content = contentChild.required(TemplateRef);
  /** What it is for, and what is chosen now. */
  protected readonly fullLabel = computed(() => {
    const [label, text] = [this.label(), this.text()];
    return text && text !== label ? `${label}: ${text}` : label;
  });
  protected readonly icons = editorIcons;
  protected readonly isOpen = signal(false);

  open(): void {
    this.panel().nativeElement.showPopover();
  }

  close(): void {
    this.panel().nativeElement.hidePopover();
  }

  protected follow(event: ToggleEvent): void {
    this.isOpen.set(event.newState === 'open');
    if (event.newState === 'closed') this.closed.emit();
  }
}
