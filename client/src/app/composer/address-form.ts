import {
  afterNextRender,
  Component,
  type ElementRef,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { completeAddress } from './formats';

/** Asks for a web address. */
@Component({
  selector: 'app-address-form',
  template: `
    <div class="field">
      <label for="address">{{ label() }}</label>
      <input
        #field
        id="address"
        type="url"
        inputmode="url"
        autocomplete="off"
        [placeholder]="hint()"
        [value]="address()"
        [attr.aria-invalid]="isWrong() || null"
        [attr.aria-describedby]="isWrong() ? 'address-error' : null"
        (input)="isWrong.set(false)"
        (keydown.enter)="$event.preventDefault(); set(field.value)"
      />
      @if (isWrong()) {
        <p class="error" id="address-error" role="alert">{{ problem() }}</p>
      }
    </div>
    <div class="actions">
      @if (address()) {
        <button type="button" (click)="changed.emit('')">Remove the link</button>
      }
      <button type="button" class="set" (click)="set(field.value)">{{ action() }}</button>
    </div>
  `,
  styles: `
    :host {
      display: grid;
      gap: 0.75rem;
      min-width: min(20rem, 85vw);
    }

    /* It does not make the panel wider. */
    .error {
      width: 0;
      min-width: 100%;
    }

    .actions {
      display: flex;
      justify-content: flex-end;
      gap: 0.5rem;
    }

    .actions button {
      padding: 0.5rem 0.875rem;
    }

    .actions .set {
      background: var(--brand);
      color: var(--brand-ink);
    }
  `,
})
export class AddressForm {
  private readonly field = viewChild.required<ElementRef<HTMLInputElement>>('field');

  readonly label = input('Web address');
  readonly hint = input('example.com');
  readonly action = input.required<string>();
  /** The one that is there already. */
  readonly address = input('');
  readonly isRight = input((address: string) => completeAddress(address) !== null);
  readonly problem = input('This does not look like a web address.');
  /** The new address. An empty one takes the link away. */
  readonly changed = output<string>();

  protected readonly isWrong = signal(false);

  constructor() {
    afterNextRender(() => {
      this.field().nativeElement.select();
    });
  }

  protected set(address: string): void {
    if (this.isRight()(address)) this.changed.emit(address);
    else this.isWrong.set(true);
  }
}
