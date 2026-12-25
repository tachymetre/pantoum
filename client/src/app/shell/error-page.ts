import { Component, inject, input, type OnInit, RESPONSE_INIT } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Header } from './header';

/** Takes the place of a page that does not exist, or that could not be loaded. */
@Component({
  selector: 'app-error-page',
  imports: [Header, RouterLink],
  template: `
    <app-header />
    <main id="main" tabindex="-1">
      @if (status() === 404) {
        <h1>There is nothing here</h1>
        <p>The address may be wrong, or the story was deleted by its author.</p>
      } @else {
        <h1>This did not work</h1>
        <p>Pantoum cannot be reached right now. Please try again in a moment.</p>
      }
      <a class="button" routerLink="/">Go to the latest stories</a>
    </main>
  `,
  styles: `
    main {
      display: grid;
      gap: 1rem;
      justify-items: center;
      padding: 20vh 1rem 2rem;
      text-align: center;
    }
  `,
})
export class ErrorPage implements OnInit {
  readonly status = input.required<number>();

  private readonly response = inject(RESPONSE_INIT, { optional: true });

  ngOnInit(): void {
    if (this.response) this.response.status = this.status();
  }
}
