import {
  afterNextRender,
  Component,
  computed,
  DestroyRef,
  inject,
  input,
  linkedSignal,
  signal,
  viewChild,
} from '@angular/core';
import { form, FormRoot, maxLength, required } from '@angular/forms/signals';
import { Router } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { formErrors } from '../api/errors';
import { PostsApi } from '../api/posts-api';
import type { Picture, Post } from '../api/types';
import { Composer } from '../composer/composer';
import { editorIcons } from '../composer/editor-icons';
import { LookPanel } from '../composer/look-panel';
import { PicturePanel } from '../composer/picture-panel';
import { ToolMenu } from '../composer/tool-menu';
import { ToolStrip } from '../composer/tool-strip';
import { Toolbar } from '../composer/toolbar';
import type { StoryDocument } from '../document/document';
import { Backdrop } from '../look/backdrop';
import { Paper } from '../look/paper';
import type { Theme } from '../look/theme';
import { WeatherLayer } from '../look/weather';
import { Header } from '../shell/header';
import { FIELD } from '../ui/field-error';
import { TimeAgo } from '../ui/time-ago';
import { type Draft, Drafts } from './drafts';

const BLANK: StoryDocument = { type: 'doc', content: [] };

/** After the last change, wait this long before saving the draft, in milliseconds. */
const PAUSE = 800;

@Component({
  selector: 'app-write-page',
  imports: [
    Backdrop,
    Composer,
    FIELD,
    FormRoot,
    Header,
    LookPanel,
    Paper,
    PicturePanel,
    TimeAgo,
    Toolbar,
    ToolMenu,
    ToolStrip,
    WeatherLayer,
  ],
  templateUrl: './write-page.html',
  styleUrl: './write-page.css',
  host: {
    // The last chance: phones close windows without asking.
    '(window:pagehide)': 'saveDraft()',
  },
})
export class WritePage {
  private readonly api = inject(PostsApi);
  private readonly drafts = inject(Drafts);
  private readonly router = inject(Router);
  private readonly composer = viewChild.required(Composer);
  private timer?: ReturnType<typeof setTimeout>;

  /** The post to change. Without one, this is going to be a new post. */
  readonly post = input<Post>();

  private readonly details = linkedSignal(() => ({
    title: this.post()?.title ?? '',
    tags:
      this.post()
        ?.tags.map(({ name }) => name)
        .join(', ') ?? '',
  }));

  protected readonly isNew = computed(() => this.post() === undefined);
  protected readonly theme = linkedSignal(() => this.post()?.theme ?? null);
  protected readonly icons = editorIcons;
  /** What the editor starts with. Nobody can write before the draft has been looked for. */
  protected readonly body = signal<StoryDocument | undefined>(undefined);
  protected readonly pictures = signal<readonly Picture[]>([]);
  /** The draft that was found, and is shown now. */
  protected readonly draft = signal<Draft | null>(null);
  protected readonly status = signal('');

  protected readonly form = form(
    this.details,
    (path) => {
      required(path.title, { message: 'Your story needs a title.' });
      maxLength(path.title, 120, { message: 'Please use at most 120 characters.' });
    },
    {
      submission: {
        action: async (fields) => {
          const { title, tags } = this.details();
          const draft = {
            title: title.trim(),
            body: this.composer().editor()?.document() ?? BLANK,
            theme: this.theme(),
            tags: tags.split(',').flatMap((tag) => tag.trim() || []),
          };
          const post = this.post();
          try {
            const { id } = await firstValueFrom(
              post ? this.api.update(post.id, draft) : this.api.create(draft),
            );
            this.forgetDraft();
            await this.router.navigate(['/post', id], { replaceUrl: true });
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

  constructor() {
    afterNextRender(() => {
      const draft = this.drafts.read(this.post()?.id);
      if (draft) {
        this.draft.set(draft);
        this.details.set({ title: draft.title, tags: draft.tags });
        this.theme.set(draft.theme);
      }
      this.pictures.set((draft ?? this.post())?.pictures ?? []);
      this.body.set(draft?.body ?? this.post()?.body ?? BLANK);
    });
    inject(DestroyRef).onDestroy(() => {
      this.saveDraft();
    });
  }

  protected setTheme(theme: Theme | null): void {
    this.theme.set(theme);
    this.touch();
  }

  protected touch(): void {
    clearTimeout(this.timer);
    this.status.set('');
    this.timer = setTimeout(() => {
      this.saveDraft();
    }, PAUSE);
  }

  protected saveDraft(): void {
    if (this.timer === undefined) return;
    clearTimeout(this.timer);
    this.timer = undefined;
    const editor = this.composer().editor();
    if (!editor) return;
    const isSaved = this.drafts.save(
      {
        ...this.details(),
        body: editor.document(),
        theme: this.theme(),
        pictures: editor.pictures(),
      },
      this.post()?.id,
    );
    this.status.set(isSaved ? 'Draft saved on this computer' : '');
  }

  protected startOver(): void {
    this.forgetDraft();
    this.details.set({
      title: this.post()?.title ?? '',
      tags:
        this.post()
          ?.tags.map(({ name }) => name)
          .join(', ') ?? '',
    });
    this.theme.set(this.post()?.theme ?? null);
    this.pictures.set(this.post()?.pictures ?? []);
    this.body.set({ ...(this.post()?.body ?? BLANK) });
    this.form().reset();
  }

  protected goOn(event: Event): void {
    event.preventDefault();
    this.composer().editor()?.focus();
  }

  private forgetDraft(): void {
    clearTimeout(this.timer);
    this.timer = undefined;
    this.status.set('');
    this.draft.set(null);
    this.drafts.discard(this.post()?.id);
  }
}
