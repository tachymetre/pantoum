import { Component, inject, Service, signal } from '@angular/core';

const DURATION = 6000;

/** Tells the visitor something in passing, at the bottom of the window. */
@Service()
export class Notice {
  private readonly current = signal('');
  private timer?: ReturnType<typeof setTimeout>;

  readonly message = this.current.asReadonly();

  show(message: string): void {
    clearTimeout(this.timer);
    this.current.set(message);
    this.timer = setTimeout(() => {
      this.current.set('');
    }, DURATION);
  }
}

@Component({
  selector: 'app-notice',
  // It has to be there before the message, or screen readers would miss it.
  host: { role: 'status' },
  template: `
    @if (notice.message(); as message) {
      <p>{{ message }}</p>
    }
  `,
  styles: `
    :host {
      position: fixed;
      inset: auto 1rem 1.5rem;
      z-index: 20;
      display: grid;
      justify-items: center;
      pointer-events: none;
    }

    p {
      max-width: 32rem;
      margin: 0;
      padding: 0.75rem 1.25rem;
      border-radius: 0.75rem;
      background: var(--brand);
      box-shadow: var(--shadow-raised);
      color: #fff;
    }

    @media (prefers-reduced-motion: no-preference) {
      p {
        animation: rise 250ms ease-out;
      }

      @keyframes rise {
        from {
          opacity: 0;
          translate: 0 1rem;
        }
      }
    }
  `,
})
export class NoticeBar {
  protected readonly notice = inject(Notice);
}
