import type { Box } from '../api/types';

/** What boxes are called until their owners find something better. */
const TITLES: Readonly<Record<Box['kind'], string>> = {
  stories: 'Stories',
  guestbook: 'Guestbook',
  friends: 'Friends',
  note: 'Note',
  list: 'My favourites',
  photos: 'Photos',
  music: 'Music',
};

export function titleOf(box: Box): string {
  const title = 'title' in box ? box.title : undefined;
  return title ?? TITLES[box.kind];
}
