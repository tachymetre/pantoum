import type { Picture } from '../api/types';
import type { PictureAttrs, Placed } from './document';

/** The width of a story on a large screen, in pixels, as in `story.css`. */
const COLUMN = 640;

/** Builds a picture with its caption. The editor and the reader share this. */
export function makeFigure(dom: Document, picture: Picture, isUrgent = false): HTMLElement {
  const figure = dom.createElement('figure');
  const frame = dom.createElement('div');
  const image = dom.createElement('img');
  const caption = dom.createElement('figcaption');
  frame.className = 'frame';

  // The browser needs these first, before it knows the address.
  image.setAttribute('loading', isUrgent ? 'eager' : 'lazy');
  image.setAttribute('decoding', 'async');
  if (isUrgent) image.setAttribute('fetchpriority', 'high');
  image.setAttribute('width', String(picture.width));
  image.setAttribute('height', String(picture.height));
  image.setAttribute('style', `background-image: url("${picture.placeholder}")`);
  if (picture.srcset) {
    image.setAttribute('sizes', sizes(100));
    image.setAttribute('srcset', picture.srcset);
  }
  image.setAttribute('src', picture.src);

  if (picture.still) {
    const choice = dom.createElement('picture');
    const still = dom.createElement('source');
    still.setAttribute('media', '(prefers-reduced-motion: reduce)');
    still.setAttribute('srcset', picture.still);
    choice.appendChild(still);
    choice.appendChild(image);
    frame.appendChild(choice);
  } else {
    frame.appendChild(image);
  }

  frame.appendChild(caption);
  figure.appendChild(frame);
  return figure;
}

/** Puts a figure into its place. */
export function placeFigure(
  figure: HTMLElement,
  { width, tilt, align }: Placed,
  ...looks: readonly (string | null | undefined)[]
): void {
  figure.className = [...looks, align].filter(Boolean).join(' ');
  figure.setAttribute('style', `--width: ${width ?? 100}%; --tilt: ${tilt ?? 0}deg`);
}

/** Gives a picture its looks. */
export function dressFigure(figure: HTMLElement, attrs: PictureAttrs): void {
  const { frame, width, caption, alt } = attrs;
  placeFigure(figure, attrs, 'picture', frame);

  const image = figure.querySelector('img');
  image?.setAttribute('alt', alt ?? '');
  if (image?.hasAttribute('sizes')) image.setAttribute('sizes', sizes(width ?? 100));

  const text = figure.querySelector('figcaption');
  if (text) text.textContent = caption ?? '';
}

/** How wide a picture is going to be, so that the browser can choose the right file before it knows the styles. */
function sizes(percent: number): string {
  return `(max-width: 48rem) ${percent}vw, ${Math.round((COLUMN * percent) / 100)}px`;
}
