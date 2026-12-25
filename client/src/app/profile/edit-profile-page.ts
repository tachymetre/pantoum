import {
  afterNextRender,
  afterRenderEffect,
  Component,
  computed,
  inject,
  Injector,
  input,
  linkedSignal,
  type OnInit,
  signal,
} from '@angular/core';
import { form, FormRoot, maxLength, required } from '@angular/forms/signals';
import { Router } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { formErrors } from '../api/errors';
import { type ProfileChange, ProfilesApi } from '../api/profiles-api';
import type { Profile } from '../api/types';
import { editorIcons } from '../composer/editor-icons';
import { EmojiPicker } from '../composer/emoji-picker';
import { LookPanel } from '../composer/look-panel';
import { ToolMenu } from '../composer/tool-menu';
import { ToolStrip } from '../composer/tool-strip';
import { Backdrop } from '../look/backdrop';
import { Paper } from '../look/paper';
import { WeatherLayer } from '../look/weather';
import { Session } from '../session/session';
import { Header } from '../shell/header';
import { FIELD } from '../ui/field-error';
import { Icon } from '../ui/icon';
import { icons } from '../ui/icons';
import { Notice } from '../ui/notice';
import { Desk } from '../workbench/desk';
import { benchIcons, kindIcons } from '../workbench/icons';
import { KINDS } from '../workbench/kinds';
import { ABOUT, Workbench } from '../workbench/workbench';
import { ProfileCard } from './profile-card';

/** Where authors say who they are, and arrange their page. It looks like the result all the time. */
@Component({
  selector: 'app-edit-profile-page',
  imports: [
    Backdrop,
    Desk,
    EmojiPicker,
    FIELD,
    FormRoot,
    Header,
    Icon,
    LookPanel,
    Paper,
    ProfileCard,
    ToolMenu,
    ToolStrip,
    WeatherLayer,
  ],
  templateUrl: './edit-profile-page.html',
  styleUrls: ['../workbench/frame.css', './edit-profile-page.css'],
  providers: [Workbench],
  host: { '(document:keydown)': 'travel($event)' },
})
export class EditProfilePage implements OnInit {
  private readonly api = inject(ProfilesApi);
  private readonly injector = inject(Injector);
  private readonly notice = inject(Notice);
  private readonly router = inject(Router);
  private readonly session = inject(Session);

  readonly profile = input.required<Profile>();

  private readonly texts = linkedSignal(() => ({
    name: this.profile().name,
    bio: this.profile().bio ?? '',
  }));
  private readonly change = computed<ProfileChange>(() => ({
    ...this.texts(),
    avatar: this.avatar(),
    theme: this.theme(),
    boxes: this.bench.boxes(),
  }));
  /** The last version that the server knows. */
  private readonly saved = signal('');

  protected readonly bench = inject(Workbench);
  protected readonly avatar = linkedSignal(() => this.profile().avatar);
  protected readonly theme = linkedSignal(() => this.profile().theme);
  protected readonly isChoosing = signal(false);
  protected readonly isAboutOpen = computed(() => this.bench.open() === ABOUT);
  protected readonly isChanged = computed(() => JSON.stringify(this.change()) !== this.saved());

  /** What others are going to see. */
  protected readonly preview = computed<Profile>(() => ({
    ...this.profile(),
    ...this.texts(),
    avatar: this.avatar(),
    theme: this.theme(),
    pictures: this.bench.pictures(),
    guestbook: this.profile().guestbook ?? { entries: [], next: null },
    mine: false,
  }));

  protected readonly icons = { ...icons, ...editorIcons, ...benchIcons };
  protected readonly kindIcons = kindIcons;
  protected readonly kinds = KINDS;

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
          if (!this.bench.check()) return undefined;
          try {
            const profile = await firstValueFrom(this.api.update(this.change()));
            this.session.update(profile);
            this.notice.show('Your page is saved.');
            await this.leave();
            return undefined;
          } catch (error) {
            return formErrors(error, fields);
          }
        },
        onInvalid: (fields) => {
          this.bench.edit(ABOUT);
          afterNextRender(
            () => {
              fields().errorSummary()[0]?.fieldTree().focusBoundControl();
            },
            { injector: this.injector },
          );
        },
      },
    },
  );

  constructor() {
    // Browsers keep pages without such a listener ready for the way back, so it only is there when it is needed.
    afterRenderEffect((onCleanup) => {
      if (!this.isChanged()) return;
      const listening = new AbortController();
      const warn = (event: Event) => {
        event.preventDefault();
      };
      addEventListener('beforeunload', warn, { signal: listening.signal });
      onCleanup(() => {
        listening.abort();
      });
    });
  }

  ngOnInit(): void {
    this.bench.start(this.profile());
    this.keep();
  }

  /** Whether nothing gets lost, or nobody minds. The router asks this before it shows another page. */
  mayLeave(): boolean {
    return !this.isChanged() || confirm('You have not saved your page. Do you want to leave it?');
  }

  /** Goes to the page as others see it. Whatever has not been saved is lost. */
  protected async leave(): Promise<void> {
    this.keep();
    await this.router.navigateByUrl(`/@${this.profile().handle}`);
  }

  protected toggleAbout(): void {
    this.bench.edit(this.isAboutOpen() ? null : ABOUT);
  }

  protected setEmoji(emoji: string): void {
    this.avatar.update((avatar) => ({ ...avatar, emoji }));
  }

  protected setColor(event: Event): void {
    const color = (event.target as HTMLInputElement).value;
    this.avatar.update((avatar) => ({ ...avatar, color }));
  }

  /** The usual keys for undo and redo */
  protected travel(event: KeyboardEvent): void {
    const { key, target } = event;
    if (!(event.ctrlKey || event.metaKey) || event.altKey) return;
    // Fields have a history of their own.
    if (target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement) return;
    const isRedo = key.toLowerCase() === 'y' || (key.toLowerCase() === 'z' && event.shiftKey);
    if (!isRedo && key.toLowerCase() !== 'z') return;
    event.preventDefault();
    if (isRedo) this.bench.redo();
    else this.bench.undo();
  }

  /** From now on, this is what everything is compared to. */
  private keep(): void {
    this.saved.set(JSON.stringify(this.change()));
  }
}
