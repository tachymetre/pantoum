import { Component, computed, input } from '@angular/core';
import type { Box, Profile } from '../api/types';
import { PostList } from '../feed/post-list';
import { Paper } from '../look/paper';
import { Favourites } from './favourites';
import { FriendsBox } from './friends-box';
import { GuestbookBox } from './guestbook-box';
import { Note } from './note';
import { PhotoWall } from './photo-wall';
import { RecordPlayer } from './record-player';
import { titleOf } from './titles';

/** One box on the page of somebody. */
@Component({
  selector: 'app-box',
  imports: [Favourites, FriendsBox, GuestbookBox, Note, Paper, PhotoWall, PostList, RecordPlayer],
  template: `
    @let box = this.box();
    @switch (box.kind) {
      @case ('note') {
        <section aria-label="Note"><app-note [note]="box" /></section>
      }
      @case ('stories') {
        <section [attr.aria-label]="title()">
          <h2
            id="stories"
            class="label"
            [class.visually-hidden]="!box.title"
            [appPaper]="profile().theme"
          >
            {{ title() }}
          </h2>
          <app-post-list [isEndless]="isLast()" />
        </section>
      }
      @default {
        <section class="card" [appPaper]="profile().theme" [attr.aria-label]="title()">
          <h2 [attr.id]="box.kind === 'guestbook' ? 'guestbook' : null">{{ title() }}</h2>
          @switch (box.kind) {
            @case ('list') {
              <app-favourites [list]="box" />
            }
            @case ('photos') {
              <app-photo-wall [pictures]="pictures()" [isUrgent]="isFirst()" />
            }
            @case ('music') {
              <app-record-player [music]="box" />
            }
            @case ('friends') {
              @if (profile().friends; as friends) {
                <app-friends-box [owner]="profile().handle" [friends]="friends" />
              }
            }
            @case ('guestbook') {
              @if (profile().guestbook; as guestbook) {
                <app-guestbook-box [host]="profile().handle" [guestbook]="guestbook" />
              }
            }
          }
        </section>
      }
    }
  `,
  styleUrl: './box-view.css',
})
export class BoxView {
  readonly box = input.required<Box>();
  /** The page that it is on. */
  readonly profile = input.required<Profile>();
  /** Whether nothing comes before it, at least not in its column. */
  readonly isFirst = input(false);
  /** Whether nothing comes after it. */
  readonly isLast = input(false);

  protected readonly title = computed(() => titleOf(this.box()));
  protected readonly pictures = computed(() => {
    const box = this.box();
    if (box.kind !== 'photos') return [];
    const known = new Map(this.profile().pictures.map((picture) => [picture.id, picture]));
    return box.pictures.flatMap((id) => known.get(id) ?? []);
  });
}
