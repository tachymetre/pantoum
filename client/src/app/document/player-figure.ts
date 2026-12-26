import type { PlayerAttrs } from './document';
import { isWebAddress } from './elements';
import { placeFigure } from './figure';
import { playerFor } from './player';

/** What to call something that has no title. */
const NAMELESS = { YouTube: 'A video', Spotify: 'Music' } as const;

/**
 * Builds a television, a record player or a cassette. All of them have the same parts, and `player.css` makes something
 * different out of them. The editor and the reader share this.
 */
export function makePlayer(dom: Document, attrs: PlayerAttrs): HTMLElement {
  const make = (tag: string, className = '', ...children: readonly Node[]) => {
    const element = dom.createElement(tag);
    if (className) element.className = className;
    for (const child of children) element.appendChild(child);
    return element;
  };
  const canPlay = playerFor(attrs) !== null;

  // Two knobs, or a record and its arm, or two reels.
  const parts = make('div', 'parts', make('i'), make('i'));
  parts.setAttribute('aria-hidden', 'true');
  // Without scripts, the button does nothing. But the title still leads to the song.
  const name = make(canPlay ? 'a' : 'span', 'name');
  const frame = make('div', 'frame', parts, make('figcaption', '', name, make('span', 'artist')));

  if (canPlay) {
    name.setAttribute('rel', 'nofollow ugc');
    const button = make('button', 'play');
    button.setAttribute('type', 'button');
    frame.appendChild(button);
  } else if (isWebAddress(attrs.source)) {
    const link = make('a', 'play', dom.createTextNode('Listen'));
    link.setAttribute('href', attrs.source);
    link.setAttribute('target', '_blank');
    link.setAttribute('rel', 'noopener nofollow ugc');
    frame.appendChild(link);
  }

  const figure = make('figure', '', frame);
  dressPlayer(figure, attrs);
  return figure;
}

/** Gives a player its looks, and writes on it what it plays. */
export function dressPlayer(figure: HTMLElement, attrs: PlayerAttrs): void {
  const { source, start, look, title, artist } = attrs;
  const player = playerFor(attrs);
  const write = (selector: string, text: string) => {
    const element = figure.querySelector(selector);
    if (element) element.textContent = text;
    return element;
  };

  placeFigure(figure, attrs, 'player', look);
  figure.setAttribute('data-source', source);
  figure.setAttribute('data-start', String(start ?? 0));
  const name = write('.name', title ?? (player ? NAMELESS[player.service] : ''));
  write('.artist', artist ?? '');
  if (!player) return;
  name?.setAttribute('href', player.href);
  label(figure, `Play from ${player.service}`);
}

/** Says what the button does next. Whoever goes from button to button hears which song it is about, too. */
export function label(figure: HTMLElement, action: string): void {
  const button = figure.querySelector('button');
  if (!button) return;
  button.textContent = action;
  button.setAttribute('aria-label', `${action}: ${nameOf(figure)}`);
}

export function nameOf(figure: HTMLElement): string {
  return figure.querySelector('.name')?.textContent ?? '';
}
