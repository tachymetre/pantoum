import type {
  Author,
  Message,
  Picture,
  Post,
  PostPage,
  PostSummary,
  Profile,
} from '../app/api/types';
import type { StoryDocument } from '../app/document/document';

/** Every text is a paragraph. */
export function aStory(...paragraphs: string[]): StoryDocument {
  return {
    type: 'doc',
    content: paragraphs.map((text) => ({
      type: 'paragraph',
      content: [{ type: 'text', text }],
    })),
  };
}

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

export function aPicture(changes: Partial<Picture> = {}): Picture {
  const id = changes.id ?? 3;
  return {
    id,
    width: 1200,
    height: 800,
    placeholder: 'data:image/webp;base64,UklGRg==',
    src: `/storage/pictures/${id}/1200.webp`,
    srcset: `/storage/pictures/${id}/480.webp 480w, /storage/pictures/${id}/1200.webp 1200w`,
    ...changes,
  };
}

export function aSummary(changes: Partial<PostSummary> = {}): PostSummary {
  return {
    id: 7,
    title: 'A week in Lisbon',
    excerpt: 'It rained every single day.',
    minutes: 3,
    publishedAt: '2026-12-24T18:00:00Z',
    likes: 4,
    liked: false,
    comments: 2,
    tags: [{ name: 'travel', slug: 'travel' }],
    author: SANDRA,
    cover: null,
    theme: null,
    ...changes,
  };
}

export function aPost(changes: Partial<Post> = {}): Post {
  return {
    ...aSummary(),
    body: aStory('It rained every single day. We loved it.'),
    pictures: [],
    conversation: { comments: [], next: null },
    mine: false,
    isByFriend: false,
    older: null,
    newer: null,
    ...changes,
  };
}

export function aProfile(changes: Partial<Profile> = {}): Profile {
  return {
    ...SANDRA,
    bio: 'I look at the sky.',
    theme: null,
    blast: null,
    joinedAt: '2026-03-01T00:00:00Z',
    stories: 1,
    likes: 2,
    boxes: { side: [], main: [{ kind: 'stories' }] },
    pictures: [],
    guestbook: null,
    friends: null,
    isFriend: false,
    mine: false,
    ...changes,
  };
}

export function aMessage(changes: Partial<Message> = {}): Message {
  return {
    id: 1,
    body: 'Nice!',
    createdAt: '2026-12-24T19:00:00Z',
    author: JONAS,
    removable: false,
    ...changes,
  };
}

/** A part of the list that the API sends. */
export function aPage(
  posts: readonly PostSummary[],
  next: number | null = null,
  fromFriends: readonly PostSummary[] = [],
): PostPage {
  return { fromFriends, posts, next };
}

/** A page of the feed, with the newest post first. */
export function summaries(from: number, to: number): PostSummary[] {
  const count = from - to + 1;
  return Array.from({ length: count }, (_, i) =>
    aSummary({ id: from - i, title: `Story ${from - i}` }),
  );
}
