import { Component, computed, Directive, inject, input } from '@angular/core';
import { type FieldTree, FormField } from '@angular/forms/signals';

/** Only complain about fields that somebody has been to. */
function messageFor(field: FieldTree<unknown>): string | undefined {
  const state = field();
  return state.touched() ? state.errors()[0]?.message : undefined;
}

/** Tells screen readers that a field is wrong, and where it says why. */
@Directive({
  // eslint-disable-next-line @angular-eslint/directive-selector -- It adds to a directive of Angular.
  selector: '[formField][id]',
  host: {
    '[attr.aria-invalid]': 'message() ? true : null',
    '[attr.aria-describedby]': 'message() ? id() + "-error" : null',
  },
})
export class DescribedField {
  private readonly formField = inject<FormField<unknown>>(FormField);

  readonly id = input.required<string>();

  protected readonly message = computed(() => messageFor(this.formField.field()));
}

@Component({
  selector: 'app-field-error',
  template: `
    @if (message(); as message) {
      <p class="error" [id]="for() + '-error'">{{ message }}</p>
    }
  `,
})
export class FieldError {
  readonly field = input.required<FieldTree<unknown>>();
  /** The id of the input. */
  readonly for = input.required<string>();

  protected readonly message = computed(() => messageFor(this.field()));
}

/** All that a field needs, to be imported together. */
export const FIELD = [FormField, DescribedField, FieldError] as const;
