import { Component, computed, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Icon } from '../ui/icon';
import { icons } from '../ui/icons';
import { ReactionsStore } from './reactions';

@Component({
  selector: 'app-comment-count',
  imports: [Icon, RouterLink],
  template: `
    <a [routerLink]="['/post', post()]" fragment="comments">
      <app-icon [path]="icons.comment" />
      {{ count() }} {{ count() === 1 ? 'comment' : 'comments' }}
    </a>
  `,
  styles: `
    a {
      display: inline-flex;
      align-items: center;
      gap: 0.375rem;
      min-height: 2rem;
      color: var(--ink-soft);
      font-variant-numeric: tabular-nums;
    }
  `,
})
export class CommentCount {
  private readonly store = inject(ReactionsStore);

  readonly post = input.required<number>();

  protected readonly icons = icons;
  protected readonly count = computed(() => this.store.of(this.post())().comments);
}
