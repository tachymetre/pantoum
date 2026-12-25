import type { StoryDocument } from '../document/document';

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

export interface PostSummary extends Likes {
  readonly id: number;
  readonly title: string;
  readonly excerpt: string;
  /** How long it takes to read. */
  readonly minutes: number;
  readonly publishedAt: string;
  readonly tags: readonly Tag[];
  readonly author: Author;
}

export interface PostLink {
  readonly id: number;
  readonly title: string;
}

export interface Post extends PostSummary {
  readonly body: StoryDocument;
  /** Whether the visitor wrote it, and may change it. */
  readonly mine: boolean;
  readonly older: PostLink | null;
  readonly newer: PostLink | null;
}

export interface PostDraft {
  readonly title: string;
  readonly body: StoryDocument;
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

export interface Highlights {
  readonly tags: readonly Tag[];
  readonly posts: readonly (PostLink & { readonly likes: number })[];
}
