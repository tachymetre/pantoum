import {
  Component,
  DOCUMENT,
  effect,
  ElementRef,
  inject,
  input,
  ViewEncapsulation,
} from '@angular/core';
import type { Picture } from '../api/types';
import type { StoryDocument } from './document';
import { Renderer } from './renderer';

/** Shows the text of a post, just as it looks in the editor. */
@Component({
  selector: 'app-story',
  template: '',
  // The editor uses the same styles, for elements that Angular does not know about.
  styleUrl: './story.css',
  encapsulation: ViewEncapsulation.None,
  host: { class: 'story' },
})
export class Story {
  readonly document = input.required<StoryDocument>();
  readonly pictures = input<readonly Picture[]>([]);

  constructor() {
    const { nativeElement: host } = inject<ElementRef<HTMLElement>>(ElementRef);
    const renderer = new Renderer(inject(DOCUMENT));
    let isThere = host.hasChildNodes();

    effect(() => {
      const story = this.document();
      const pictures = this.pictures();
      // The first time, the story may have come with the page.
      if (!isThere) {
        host.textContent = '';
        host.appendChild(renderer.render(story, pictures));
      }
      isThere = false;
    });
  }
}
