import { Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import type { Tag } from '../api/types';

@Component({
  selector: 'app-tag-list',
  imports: [RouterLink],
  template: `
    <ul aria-label="Topics">
      @for (tag of tags(); track tag.slug) {
        <li>
          <a routerLink="/" [queryParams]="{ tag: tag.slug }">{{ tag.name }}</a>
        </li>
      }
    </ul>
  `,
  styles: `
    ul {
      display: flex;
      flex-wrap: wrap;
      gap: 0.5rem;
    }

    a {
      display: block;
      padding: 0.125rem 0.75rem;
      border-radius: 1rem;
      background: var(--surface-hover);
      font-size: 0.875rem;
    }
  `,
})
export class TagList {
  readonly tags = input.required<readonly Tag[]>();
}
