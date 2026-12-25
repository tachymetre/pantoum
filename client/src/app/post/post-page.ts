import {
  Component,
  effect,
  type ElementRef,
  inject,
  input,
  signal,
  viewChild,
} from '@angular/core';
import { Meta, Title } from '@angular/platform-browser';
import { Router, RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { messageOf } from '../api/errors';
import { PostsApi } from '../api/posts-api';
import type { Post } from '../api/types';
import { Story } from '../document/story';
import { FriendButton } from '../friends/friend-button';
import { Backdrop } from '../look/backdrop';
import { Paper } from '../look/paper';
import { WeatherLayer } from '../look/weather';
import { Header } from '../shell/header';
import { Icon } from '../ui/icon';
import { icons } from '../ui/icons';
import { Notice } from '../ui/notice';
import { Byline } from './byline';
import { CommentCount } from './comment-count';
import { Comments } from './comments';
import { LikeButton } from './like-button';
import { PostLoader } from './post-loader';
import { TagList } from './tag-list';

@Component({
  selector: 'app-post-page',
  imports: [
    Backdrop,
    Byline,
    CommentCount,
    Comments,
    FriendButton,
    Header,
    Icon,
    LikeButton,
    Paper,
    RouterLink,
    Story,
    TagList,
    WeatherLayer,
  ],
  templateUrl: './post-page.html',
  styleUrl: './post-page.css',
})
export class PostPage {
  private readonly api = inject(PostsApi);
  private readonly router = inject(Router);
  private readonly notice = inject(Notice);
  private readonly dialog = viewChild<ElementRef<HTMLDialogElement>>('dialog');

  readonly post = input.required<Post>();

  protected readonly loader = inject(PostLoader);
  protected readonly icons = icons;
  protected readonly isDeleting = signal(false);

  constructor() {
    const title = inject(Title);
    const meta = inject(Meta);
    effect(() => {
      const post = this.post();
      title.setTitle(`${post.title} · Pantoum`);
      meta.updateTag({ name: 'description', content: post.excerpt });
    });
  }

  protected askToDelete(): void {
    this.dialog()?.nativeElement.showModal();
  }

  protected async delete(): Promise<void> {
    this.isDeleting.set(true);
    try {
      await firstValueFrom(this.api.delete(this.post().id));
      this.notice.show('Your story is deleted.');
      await this.router.navigateByUrl('/', { replaceUrl: true });
    } catch (error) {
      this.notice.show(messageOf(error));
      this.dialog()?.nativeElement.close();
    } finally {
      this.isDeleting.set(false);
    }
  }
}
