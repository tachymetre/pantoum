import { Component, computed, effect, inject, input, linkedSignal } from '@angular/core';
import { Meta, Title } from '@angular/platform-browser';
import { firstValueFrom } from 'rxjs';
import { ProfilesApi } from '../api/profiles-api';
import type { Profile } from '../api/types';
import { BoxView } from '../boxes/box-view';
import { withEmoji } from '../document/smileys';
import { Backdrop } from '../look/backdrop';
import { Paper } from '../look/paper';
import { WeatherLayer } from '../look/weather';
import { Header } from '../shell/header';
import { injectAttempts } from '../ui/attempts';
import { ProfileCard } from './profile-card';

/** The page of somebody, arranged the way they want it. */
@Component({
  selector: 'app-profile-page',
  imports: [Backdrop, BoxView, Header, Paper, ProfileCard, WeatherLayer],
  template: `
    <app-header />
    <app-backdrop [theme]="current().theme">
      @if (current().theme?.weather; as weather) {
        <app-weather [kind]="weather" />
      }
      <main id="main" tabindex="-1" [class.is-wide]="current().boxes.side.length > 0">
        <section [appPaper]="current().theme" [attr.aria-label]="'About ' + current().name">
          <app-profile-card [profile]="current()">
            @if (current().mine) {
              <form (submit)="send($event, field)">
                <input
                  #field
                  maxlength="140"
                  autocomplete="off"
                  aria-label="Your blast"
                  placeholder="What is your blast?"
                />
                <button type="submit" class="button" [disabled]="isBusy()">Blast it</button>
              </form>
            }
          </app-profile-card>
        </section>
        @for (column of columns; track column) {
          <div [class]="column">
            @for (box of current().boxes[column]; track $index) {
              <app-box
                [box]="box"
                [profile]="current()"
                [isFirst]="$first"
                [isLast]="box === last()"
              />
            }
          </div>
        }
      </main>
    </app-backdrop>
  `,
  styleUrl: './profile-page.css',
})
export class ProfilePage {
  private readonly api = inject(ProfilesApi);
  private readonly attempts = injectAttempts();

  readonly profile = input.required<Profile>();

  protected readonly columns = ['side', 'main'] as const;
  protected readonly current = linkedSignal(() => this.profile());
  protected readonly last = computed(() => {
    const { side, main } = this.current().boxes;
    return main.at(-1) ?? side.at(-1);
  });
  protected readonly isBusy = this.attempts.isBusy;

  constructor() {
    const title = inject(Title);
    const meta = inject(Meta);
    effect(() => {
      const { name, bio } = this.current();
      title.setTitle(`${name} · Pantoum`);
      meta.updateTag({ name: 'description', content: bio ?? `The stories of ${name}` });
    });
  }

  /** An empty one takes the last blast back. */
  protected async send(event: Event, field: HTMLInputElement): Promise<void> {
    event.preventDefault();
    await this.attempts.attempt(async () => {
      const blast = withEmoji(field.value.trim());
      this.current.set(await firstValueFrom(this.api.update({ blast })));
      field.value = '';
    });
  }
}
