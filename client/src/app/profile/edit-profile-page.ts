import { Component, computed, inject, input, linkedSignal, signal } from '@angular/core';
import { form, FormRoot, maxLength, required } from '@angular/forms/signals';
import { Router, RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { formErrors } from '../api/errors';
import { ProfilesApi } from '../api/profiles-api';
import type { Profile } from '../api/types';
import { EmojiPicker } from '../composer/emoji-picker';
import { LookPanel } from '../composer/look-panel';
import { Backdrop } from '../look/backdrop';
import { Paper } from '../look/paper';
import { WeatherLayer } from '../look/weather';
import { Session } from '../session/session';
import { Header } from '../shell/header';
import { FIELD } from '../ui/field-error';
import { Notice } from '../ui/notice';
import { ProfileCard } from './profile-card';

/** Where users say who they are. The page looks like the result all the time. */
@Component({
  selector: 'app-edit-profile-page',
  imports: [
    Backdrop,
    EmojiPicker,
    FIELD,
    FormRoot,
    Header,
    LookPanel,
    Paper,
    ProfileCard,
    RouterLink,
    WeatherLayer,
  ],
  templateUrl: './edit-profile-page.html',
  styleUrl: './edit-profile-page.css',
})
export class EditProfilePage {
  private readonly api = inject(ProfilesApi);
  private readonly notice = inject(Notice);
  private readonly router = inject(Router);
  private readonly session = inject(Session);

  readonly profile = input.required<Profile>();

  private readonly texts = linkedSignal(() => ({
    name: this.profile().name,
    bio: this.profile().bio ?? '',
  }));
  protected readonly avatar = linkedSignal(() => this.profile().avatar);
  protected readonly theme = linkedSignal(() => this.profile().theme);
  protected readonly isChoosing = signal(false);

  /** What others are going to see. */
  protected readonly preview = computed<Profile>(() => ({
    ...this.profile(),
    ...this.texts(),
    avatar: this.avatar(),
    theme: this.theme(),
    mine: false,
  }));

  protected readonly form = form(
    this.texts,
    (path) => {
      required(path.name, { message: 'Please tell us your name.' });
      maxLength(path.name, 50, { message: 'Please use at most 50 characters.' });
      maxLength(path.bio, 300, { message: 'Please use at most 300 characters.' });
    },
    {
      submission: {
        action: async (fields) => {
          try {
            const change = { ...this.texts(), avatar: this.avatar(), theme: this.theme() };
            const profile = await firstValueFrom(this.api.update(change));
            this.session.update(profile);
            this.notice.show('Your page is saved.');
            await this.router.navigateByUrl(`/@${profile.handle}`);
            return undefined;
          } catch (error) {
            return formErrors(error, fields);
          }
        },
        onInvalid: (fields) => {
          fields().errorSummary()[0]?.fieldTree().focusBoundControl();
        },
      },
    },
  );

  protected setEmoji(emoji: string): void {
    this.avatar.update((avatar) => ({ ...avatar, emoji }));
  }

  protected setColor(event: Event): void {
    const color = (event.target as HTMLInputElement).value;
    this.avatar.update((avatar) => ({ ...avatar, color }));
  }
}
