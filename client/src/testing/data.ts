import type { Author, Post, PostSummary } from '../app/api/types';

export const SANDRA: Author = {
  name: 'Sandra Dang',
  handle: 'sandra-dang',
  avatar: { emoji: '🦊', color: '#ffd6a5' },
};

export const JONAS: Author = {
  name: 'Jonas Berg',
  handle: 'jonas-berg',
  avatar: { emoji: '🐻', color: '#caffbf' },
};

export function aSummary(changes: Partial<PostSummary> = {}): PostSummary {
  return {
    id: 7,
    title: 'A week in Lisbon',
    excerpt: 'It rained every single day.',
    minutes: 3,
    publishedAt: '2026-12-24T18:00:00Z',
    likes: 4,
    liked: false,
    tags: [{ name: 'travel', slug: 'travel' }],
    author: SANDRA,
    ...changes,
  };
}

export function aPost(changes: Partial<Post> = {}): Post {
  return {
    ...aSummary(),
    body: 'It rained every single day. We loved it.',
    mine: false,
    older: null,
    newer: null,
    ...changes,
  };
}

/** A page of the feed, with the newest post first. */
export function summaries(from: number, to: number): PostSummary[] {
  const count = from - to + 1;
  return Array.from({ length: count }, (_, i) =>
    aSummary({ id: from - i, title: `Story ${from - i}` }),
  );
}
