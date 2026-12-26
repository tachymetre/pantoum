import { Component, computed, input } from '@angular/core';
import type { BoxOf } from '../api/types';
import type { StoryDocument } from '../document/document';
import { Story } from '../document/story';

/** A song on the page of somebody. It looks like the record player in a story, and plays in the same way. */
@Component({
  selector: 'app-record-player',
  imports: [Story],
  template: '<app-story [document]="story()" />',
  // Some boxes are wide, but record players are not.
  styles: `
    :host {
      display: block;
      max-width: 30rem;
    }
  `,
})
export class RecordPlayer {
  readonly music = input.required<BoxOf<'music'>>();

  protected readonly story = computed(
    (): StoryDocument => {
      const { song, artist, href } = this.music();
      const attrs = { source: href ?? '', look: 'turntable', title: song, artist } as const;
      return { type: 'doc', content: [{ type: 'player', attrs }] };
    },
    // When something else on the page changes, the song goes on.
    { equal: (a, b) => JSON.stringify(a) === JSON.stringify(b) },
  );
}
