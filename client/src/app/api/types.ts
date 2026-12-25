import type { Color, StoryDocument } from '../document/document';
import type { Theme } from '../look/theme';

export interface Author {
  readonly name: string;
  readonly handle: string;
  readonly avatar: Avatar;
}

export interface Avatar {
  readonly emoji: string;
  readonly color: string;
}

export interface Tag {
  readonly name: string;
  readonly slug: string;
}

export interface Likes {
  readonly likes: number;
  readonly liked: boolean;
}

/** An uploaded picture. */
export interface Picture {
  readonly id: number;
  readonly width: number;
  readonly height: number;
  /** A tiny preview, as a data URL. */
  readonly placeholder: string;
  readonly src: string;
  /** Smaller versions. Animated pictures have none. */
  readonly srcset?: string;
  /** The first moment of an animated picture. */
  readonly still?: string;
}

export interface PostSummary extends Likes {
  readonly id: number;
  /** How many there are. */
  readonly comments: number;
  readonly title: string;
  readonly excerpt: string;
  /** How long it takes to read. */
  readonly minutes: number;
  readonly publishedAt: string;
  readonly tags: readonly Tag[];
  readonly author: Author;
  /** The first picture of the story. */
  readonly cover: Picture | null;
  /** What makes the story look different from others. */
  readonly theme: Theme | null;
}

export interface PostLink {
  readonly id: number;
  readonly title: string;
}

export interface Post extends PostSummary {
  readonly body: StoryDocument;
  /** All pictures of the story. */
  readonly pictures: readonly Picture[];
  /** The first comments. */
  readonly conversation: Conversation;
  /** Whether the visitor wrote it, and may change it. */
  readonly mine: boolean;
  readonly older: PostLink | null;
  readonly newer: PostLink | null;
}

/** What somebody has written, below a post or in a guestbook. */
export interface Message {
  readonly id: number;
  readonly body: string;
  readonly createdAt: string;
  readonly author: Author;
  /** Whether the visitor may remove it. */
  readonly removable: boolean;
}

/** A part of what people say about a post, from old to new. */
export interface Conversation {
  readonly comments: readonly Message[];
  /** Continue with `after` set to this. It is null at the end. */
  readonly next: number | null;
}

export interface PostDraft {
  readonly title: string;
  readonly body: StoryDocument;
  readonly theme: Theme | null;
  readonly tags: readonly string[];
}

export interface PostPage {
  readonly posts: readonly PostSummary[];
  /** Continue with `before` set to this. It is null at the end. */
  readonly next: number | null;
}

export interface PostFilter {
  readonly search?: string;
  readonly tag?: string;
  readonly author?: string;
  /** Only posts that are older than this one. */
  readonly before?: number;
}

/** A short message to the world. */
export interface Blast {
  readonly text: string;
  readonly at: string;
}

export interface ListItem {
  readonly text: string;
  readonly href?: string;
}

/** Something that authors put on their page. */
export type Box =
  | { readonly kind: 'stories' | 'guestbook'; readonly title?: string }
  | { readonly kind: 'note'; readonly text: string; readonly color: Color }
  | {
      readonly kind: 'list';
      readonly title?: string;
      /** An emoji in front of every item. Without it, they are numbered. */
      readonly marker?: string;
      readonly items: readonly ListItem[];
    }
  | { readonly kind: 'photos'; readonly title?: string; readonly pictures: readonly number[] }
  | {
      readonly kind: 'music';
      readonly title?: string;
      readonly song: string;
      readonly artist?: string;
      readonly href?: string;
    };

export type BoxOf<Kind extends Box['kind']> = Extract<Box, { readonly kind: Kind }>;

/** The two columns of a page: a narrow one and a wide one, from top to bottom. */
export interface Boxes {
  readonly side: readonly Box[];
  readonly main: readonly Box[];
}

/** A part of what guests have written, from new to old. */
export interface Guestbook {
  readonly entries: readonly Message[];
  /** Continue with `before` set to this. It is null at the end. */
  readonly next: number | null;
}

/** The page of a user. */
export interface Profile extends Author {
  readonly bio: string | null;
  readonly theme: Theme | null;
  readonly blast: Blast | null;
  readonly joinedAt: string;
  /** How many the user has written. */
  readonly stories: number;
  /** How many all of these stories have together. */
  readonly likes: number;
  readonly boxes: Boxes;
  /** All pictures in the boxes. */
  readonly pictures: readonly Picture[];
  /** Only there if one of the boxes is a guestbook. */
  readonly guestbook: Guestbook | null;
  readonly mine: boolean;
}

/** Somebody likes a story of the visitor, has commented on it, or has written in the guestbook. */
export interface Notification {
  readonly id: number;
  readonly actor: Author;
  /** Without one, this is about the guestbook. */
  readonly post: PostLink | null;
  /** The beginning of what somebody has written. Without it, this is about a like. */
  readonly comment: string | null;
  readonly at: string;
  readonly isNew: boolean;
}

export interface Highlights {
  readonly tags: readonly Tag[];
  readonly posts: readonly (PostLink & { readonly likes: number })[];
  readonly blasts: readonly (Blast & { readonly author: Author })[];
}
