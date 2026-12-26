import { Component, ViewEncapsulation } from '@angular/core';
import { playerFor } from './player';
import { label, makePlayer, nameOf } from './player-figure';

/**
 * Everything that it takes to show and to play music and videos, together with the styles. It is only loaded for stories
 * and pages that have some. As a component, it brings its styles along, on the server as well as in the browser.
 */
@Component({
  selector: 'app-player-kit',
  template: '',
  // They are for elements that Angular does not know about.
  styleUrl: './player.css',
  encapsulation: ViewEncapsulation.None,
})
export class PlayerKit {
  readonly make = makePlayer;

  /** Starts a player, or stops it. There is only one that plays, because nobody can listen to two songs at once. */
  toggle(figure: HTMLElement): void {
    const wasOn = figure.classList.contains('is-on');
    for (const other of figure.ownerDocument.querySelectorAll<HTMLElement>('.player.is-on')) {
      this.stop(other);
    }
    if (!wasOn) this.start(figure);
  }

  private start(figure: HTMLElement): void {
    const player = this.playerIn(figure);
    if (!player) return;
    const frame = figure.ownerDocument.createElement('iframe');
    frame.className = player.service;
    frame.title = nameOf(figure);
    frame.allow = 'autoplay; encrypted-media; fullscreen; picture-in-picture';
    // YouTube does not play for pages that hide who they are.
    frame.referrerPolicy = 'strict-origin-when-cross-origin';
    frame.src = player.src;
    // Televisions have a place for it. Next to the others, there is a second screen.
    const isTelevision = figure.classList.contains('television');
    (isTelevision ? figure.querySelector('.frame') : figure)?.append(frame);
    figure.classList.add('is-on');
    label(figure, 'Stop');
  }

  private stop(figure: HTMLElement): void {
    figure.querySelector('iframe')?.remove();
    figure.classList.remove('is-on');
    label(figure, `Play from ${this.playerIn(figure)?.service ?? ''}`);
  }

  private playerIn({ dataset }: HTMLElement) {
    return playerFor({ source: dataset['source'] ?? '', start: Number(dataset['start']) });
  }
}
