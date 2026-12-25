import { Component, input } from '@angular/core';
import type { Avatar as AvatarData } from '../api/types';

@Component({
  selector: 'app-avatar',
  host: { 'aria-hidden': 'true', '[style.background]': 'avatar().color' },
  template: `{{ avatar().emoji }}`,
  styles: `
    :host {
      display: inline-grid;
      flex: none;
      place-items: center;
      width: var(--size, 2.5rem);
      height: var(--size, 2.5rem);
      border-radius: 50%;
      font-size: calc(var(--size, 2.5rem) * 0.55);
      line-height: 1;
      user-select: none;
    }
  `,
})
export class Avatar {
  readonly avatar = input.required<AvatarData>();
}
