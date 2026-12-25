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

@Component({
  selector: 'app-link-form',
  template: `
    <div class="field">
      <label for="address">Web address</label>
      <input
        #field
        id="address"
        type="url"
        inputmode="url"
        autocomplete="off"
        placeholder="example.com"
        [value]="address()"
        [attr.aria-invalid]="isWrong() || null"
        [attr.aria-describedby]="isWrong() ? 'address-error' : null"
        (input)="isWrong.set(false)"
        (keydown.enter)="$event.preventDefault(); set(field.value)"
      />
      @if (isWrong()) {
        <p class="error" id="address-error">This does not look like a web address.</p>
      }
    </div>
    <div class="actions">
      @if (address()) {
        <button type="button" (click)="changed.emit('')">Remove the link</button>
      }
      <button type="button" class="set" (click)="set(field.value)">Set the link</button>
    </div>
  `,
  styles: `
    :host {
      display: grid;
      gap: 0.75rem;
      min-width: 18rem;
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
export class LinkForm {
  private readonly field = viewChild.required<ElementRef<HTMLInputElement>>('field');

  readonly address = input.required<string>();
  /** The new address. An empty one takes the link away. */
  readonly changed = output<string>();

  protected readonly isWrong = signal(false);

  constructor() {
    afterNextRender(() => {
      this.field().nativeElement.select();
    });
  }

  protected set(address: string): void {
    if (completeAddress(address) === null) this.isWrong.set(true);
    else this.changed.emit(address);
  }
}
