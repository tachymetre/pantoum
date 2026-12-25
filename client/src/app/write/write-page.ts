import { Component, computed, inject, input, linkedSignal } from '@angular/core';
import { form, FormRoot, maxLength, required } from '@angular/forms/signals';
import { Router } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { formErrors } from '../api/errors';
import { PostsApi } from '../api/posts-api';
import type { Post } from '../api/types';
import { Header } from '../shell/header';
import { FIELD } from '../ui/field-error';

@Component({
  selector: 'app-write-page',
  imports: [FIELD, FormRoot, Header],
  templateUrl: './write-page.html',
  styleUrl: './write-page.css',
})
export class WritePage {
  private readonly api = inject(PostsApi);
  private readonly router = inject(Router);

  /** The post to change. Without one, this is going to be a new post. */
  readonly post = input<Post>();

  private readonly draft = linkedSignal(() => ({
    title: this.post()?.title ?? '',
    body: this.post()?.body ?? '',
    tags:
      this.post()
        ?.tags.map(({ name }) => name)
        .join(', ') ?? '',
  }));

  protected readonly isNew = computed(() => this.post() === undefined);

  protected readonly form = form(
    this.draft,
    (path) => {
      required(path.title, { message: 'Your story needs a title.' });
      maxLength(path.title, 120, { message: 'Please use at most 120 characters.' });
      required(path.body, { message: 'There is nothing to read yet.' });
    },
    {
      submission: {
        action: async (fields) => {
          const { title, body, tags } = this.draft();
          const draft = {
            title,
            body,
            tags: tags.split(',').flatMap((tag) => tag.trim() || []),
          };
          const post = this.post();
          try {
            const { id } = await firstValueFrom(
              post ? this.api.update(post.id, draft) : this.api.create(draft),
            );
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
}
