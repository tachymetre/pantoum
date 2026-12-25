import type { Box } from '../api/types';
import { titleOf } from '../boxes/titles';
import { isWebAddress } from '../document/elements';
import { withEmoji } from '../document/smileys';
import { MAX_ADDRESS, MAX_ITEM, MAX_ITEMS, MAX_TITLE } from './limits';

type Kind = Box['kind'];

export interface KindInfo {
  readonly kind: Kind;
  readonly name: string;
  readonly hint: string;
}

/** What can be added to a page. The stories are always there. */
export const KINDS: readonly KindInfo[] = [
  { kind: 'note', name: 'Note', hint: 'A few words on a piece of paper' },
  { kind: 'list', name: 'List', hint: 'The best films, or the worst jokes' },
  { kind: 'photos', name: 'Photos', hint: 'Up to twelve of them on a wall' },
  { kind: 'music', name: 'Music', hint: 'A song on a record player' },
  { kind: 'guestbook', name: 'Guestbook', hint: 'For messages from your visitors' },
  { kind: 'friends', name: 'Friends', hint: 'Whose stories you like to read' },
];

/** Nobody needs two of these. */
export const ONLY_ONCE: readonly Kind[] = ['stories', 'guestbook', 'friends'];

export function blank(kind: Kind): Box {
  switch (kind) {
    case 'stories':
    case 'guestbook':
    case 'friends':
      return { kind };
    case 'note':
      return { kind, text: '', color: 'yellow' };
    case 'list':
      return { kind, items: [] };
    case 'photos':
      return { kind, pictures: [] };
    case 'music':
      return { kind, song: '' };
  }
}

/** Whether there is nothing to see in a box yet. */
export function isBlank(box: Box): boolean {
  switch (box.kind) {
    case 'stories':
    case 'guestbook':
    case 'friends':
      return false;
    case 'note':
      return box.text.trim() === '';
    case 'list':
      return box.items.length === 0;
    case 'photos':
      return box.pictures.length === 0;
    case 'music':
      return box.song.trim() === '';
  }
}

const WHAT_IS_MISSING: Readonly<Partial<Record<Kind, string>>> = {
  note: 'There is nothing on this note yet.',
  list: 'There is nothing on this list yet.',
  photos: 'There are no photos in this box yet.',
  music: 'Please tell us which song this is.',
};

/** Why a box cannot be saved like this. The fields already keep to all other limits. */
export function problemOf(box: Box): string | null {
  if (isBlank(box)) return WHAT_IS_MISSING[box.kind] ?? null;
  if (box.kind === 'list') {
    if (box.items.length > MAX_ITEMS) return `Please use at most ${MAX_ITEMS} lines.`;
    if (box.items.some(({ text }) => text.length > MAX_ITEM)) {
      return `Please use at most ${MAX_ITEM} characters in each line.`;
    }
    if (box.items.some(({ href }) => (href?.length ?? 0) > MAX_ADDRESS)) {
      return 'One of the web addresses is too long.';
    }
  }
  if (box.kind === 'music') {
    const href = box.href?.trim();
    if (href && !isWebAddress(href)) return 'This does not look like a web address.';
  }
  return null;
}

/** What is worth saving: no empty fields and no stray spaces, but emoji instead of smileys. */
export function neat(box: Box): Box {
  switch (box.kind) {
    case 'stories':
    case 'guestbook':
    case 'friends':
      return { kind: box.kind, ...titled(box) };
    case 'note':
      return { kind: 'note', text: withEmoji(box.text.trim()), color: box.color };
    case 'list':
      return {
        kind: 'list',
        ...titled(box),
        ...(box.marker && { marker: box.marker }),
        items: box.items.map((item) => ({ ...item, text: withEmoji(item.text) })),
      };
    case 'photos':
      return { kind: 'photos', ...titled(box), pictures: box.pictures };
    case 'music': {
      const artist = box.artist?.trim();
      const href = box.href?.trim();
      return {
        kind: 'music',
        ...titled(box),
        song: withEmoji(box.song.trim()),
        ...(artist && { artist: withEmoji(artist) }),
        ...(href && { href }),
      };
    }
  }
}

function titled(box: { readonly title?: string }): { readonly title?: string } {
  const title = box.title?.trim();
  return title ? { title: withEmoji(title) } : {};
}

/** What to call a box on the workbench. Notes have no title, but they begin with something. */
export function nameOf(box: Box): string {
  const tidy = neat(box);
  const line = tidy.kind === 'note' ? tidy.text.split('\n', 1)[0] : undefined;
  if (!line) return titleOf(tidy);
  return line.length > MAX_TITLE ? `${line.slice(0, MAX_TITLE).replace(/\s+\S*$/, '')}…` : line;
}
