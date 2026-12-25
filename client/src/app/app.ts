import { Component, computed, inject, ViewEncapsulation } from '@angular/core';
import { Router, RouterOutlet } from '@angular/router';
import { NoticeBar } from './ui/notice';

@Component({
  selector: 'app-root',
  imports: [NoticeBar, RouterOutlet],
  template: `
    <a class="skip-link" href="#main" (click)="skip($event)">Skip to the content</a>
    @if (isNavigating()) {
      <div class="progress" role="progressbar" aria-label="Loading the page"></div>
    }
    <router-outlet />
    <app-notice />
  `,
  // These are the styles of the whole app. The server puts component styles into the page itself, so there is no style
  // sheet that the first paint would have to wait for.
  styleUrl: './app.css',
  encapsulation: ViewEncapsulation.None,
})
export class App {
  private readonly router = inject(Router);

  protected readonly isNavigating = computed(() => this.router.currentNavigation() !== null);

  /** A plain link would lead to the home page, because fragments are relative to the base address. */
  protected skip(event: Event): void {
    event.preventDefault();
    document.getElementById('main')?.focus();
  }
}
