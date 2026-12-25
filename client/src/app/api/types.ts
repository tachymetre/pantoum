import type { StoryDocument } from '../document/document';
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
  readonly mine: boolean;
}

/** Somebody likes a story of the visitor, or has commented on it. */
export interface Notification {
  readonly id: number;
  readonly actor: Author;
  readonly post: PostLink;
  /** The beginning of the comment. Without one, this is about a like. */
  readonly comment: string | null;
  readonly at: string;
  readonly isNew: boolean;
}

export interface Highlights {
  readonly tags: readonly Tag[];
  readonly posts: readonly (PostLink & { readonly likes: number })[];
  readonly blasts: readonly (Blast & { readonly author: Author })[];
}
