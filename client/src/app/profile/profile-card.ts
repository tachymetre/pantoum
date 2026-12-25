import { Component, computed, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import type { Profile } from '../api/types';
import { FriendButton } from '../friends/friend-button';
import { Avatar } from '../ui/avatar';
import { Bubble } from '../ui/bubble';
import { Icon } from '../ui/icon';
import { icons } from '../ui/icons';
import { TimeAgo } from '../ui/time-ago';

const MONTH = new Intl.DateTimeFormat('en', { month: 'long', year: 'numeric', timeZone: 'UTC' });

/** Who somebody is, at the top of their page. */
@Component({
  selector: 'app-profile-card',
  imports: [Avatar, Bubble, FriendButton, Icon, RouterLink, TimeAgo],
  template: `
    <app-avatar [avatar]="profile().avatar" />
    <div class="about">
      <div class="name">
        <h1>{{ profile().name }}</h1>
        @if (profile().mine) {
          <a class="button plain" routerLink="/me"><app-icon [path]="icons.pen" /> Change</a>
        } @else {
          <app-friend-button [handle]="profile().handle" />
        }
      </div>
      @if (profile().blast; as blast) {
        <app-bubble>
          {{ blast.text }} <time [attr.datetime]="blast.at">{{ blast.at | timeAgo }}</time>
        </app-bubble>
      }
      <ng-content />
      @if (profile().bio; as bio) {
        <p class="bio">{{ bio }}</p>
      }
      <ul>
        <li>
          <a [routerLink]="[]" fragment="stories">
            <strong>{{ profile().stories }}</strong>
            {{ profile().stories === 1 ? 'story' : 'stories' }}
          </a>
        </li>
        <li>
          <strong>{{ profile().likes }}</strong> {{ profile().likes === 1 ? 'like' : 'likes' }}
        </li>
        <li>Here since {{ joined() }}</li>
      </ul>
    </div>
  `,
  styleUrl: './profile-card.css',
})
export class ProfileCard {
  readonly profile = input.required<Profile>();

  protected readonly joined = computed(() => MONTH.format(Date.parse(this.profile().joinedAt)));

  protected readonly icons = icons;
}
