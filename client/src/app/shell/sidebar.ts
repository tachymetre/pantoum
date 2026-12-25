import { Component, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import type { Highlights } from '../api/types';
import { PostLoader } from '../post/post-loader';
import { Avatar } from '../ui/avatar';
import { Bubble } from '../ui/bubble';
import { Icon } from '../ui/icon';
import { icons } from '../ui/icons';

@Component({
  selector: 'app-sidebar',
  imports: [Avatar, Bubble, Icon, RouterLink],
  templateUrl: './sidebar.html',
  styleUrl: './sidebar.css',
  host: { role: 'complementary', 'aria-label': 'About Pantoum' },
})
export class Sidebar {
  readonly highlights = input.required<Highlights>();
  readonly tag = input<string>();

  protected readonly loader = inject(PostLoader);
  protected readonly icons = icons;
}
