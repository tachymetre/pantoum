import { Component, effect, inject, input, linkedSignal, signal } from '@angular/core';
import { Meta, Title } from '@angular/platform-browser';
import { firstValueFrom } from 'rxjs';
import { messageOf } from '../api/errors';
import { ProfilesApi } from '../api/profiles-api';
import type { Profile } from '../api/types';
import { withEmoji } from '../document/smileys';
import { PostList } from '../feed/post-list';
import { Backdrop } from '../look/backdrop';
import { Paper } from '../look/paper';
import { WeatherLayer } from '../look/weather';
import { Header } from '../shell/header';
import { Notice } from '../ui/notice';
import { ProfileCard } from './profile-card';

/** The page of somebody, with everything that they have written. */
@Component({
  selector: 'app-profile-page',
  imports: [Backdrop, Header, Paper, PostList, ProfileCard, WeatherLayer],
  template: `
    <app-header />
    <app-backdrop [theme]="current().theme">
      @if (current().theme?.weather; as weather) {
        <app-weather [kind]="weather" />
      }
      <main id="main" tabindex="-1">
        <section [appPaper]="current().theme">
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
        <h2 class="visually-hidden">Stories</h2>
        <app-post-list />
      </main>
    </app-backdrop>
  `,
  styleUrl: './profile-page.css',
})
export class ProfilePage {
  private readonly api = inject(ProfilesApi);
  private readonly notice = inject(Notice);

  readonly profile = input.required<Profile>();

  protected readonly current = linkedSignal(() => this.profile());
  protected readonly isBusy = signal(false);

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
    this.isBusy.set(true);
    try {
      const blast = withEmoji(field.value.trim());
      this.current.set(await firstValueFrom(this.api.update({ blast })));
      field.value = '';
    } catch (error) {
      this.notice.show(messageOf(error));
    } finally {
      this.isBusy.set(false);
    }
  }
}
