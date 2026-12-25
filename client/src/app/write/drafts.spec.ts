import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { aPicture, aStory, JONAS, SANDRA } from '../../testing/data';
import type { Author } from '../api/types';
import { Session } from '../session/session';
import { Drafts } from './drafts';

describe('Drafts', () => {
  const user = signal<Author | null>(SANDRA);
  const draft = {
    title: 'Hello',
    body: aStory('World'),
    theme: { page: '#112233', paper: '#ffffff', accent: '#5557a5' },
    pictures: [aPicture()],
    tags: 'a, b',
  };
  let drafts: Drafts;

  beforeEach(() => {
    localStorage.clear();
    user.set(SANDRA);
    TestBed.configureTestingModule({ providers: [{ provide: Session, useValue: { user } }] });
    drafts = TestBed.inject(Drafts);
  });

  it('remembers what somebody has written, and when', () => {
    expect(drafts.read()).toBeNull();
    expect(drafts.save(draft)).toBe(true);
    const found = drafts.read();
    expect(found).toMatchObject(draft);
    expect(Date.now() - Date.parse(found?.savedAt ?? '')).toBeLessThan(5000);
    drafts.discard();
    expect(drafts.read()).toBeNull();
  });

  it('has one draft for every post, and one for the next one', () => {
    drafts.save(draft);
    drafts.save({ ...draft, title: 'Seven' }, 7);
    expect(drafts.read()?.title).toBe('Hello');
    expect(drafts.read(7)?.title).toBe('Seven');
    expect(drafts.read(8)).toBeNull();
  });

  it('shows nobody the draft of somebody else', () => {
    drafts.save(draft);
    user.set(JONAS);
    expect(drafts.read()).toBeNull();
  });

  it('does without a place to save things', () => {
    const error = new DOMException('Full', 'QuotaExceededError');
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw error;
    });
    expect(drafts.save(draft)).toBe(false);
    vi.restoreAllMocks();
    localStorage.setItem('draft/sandra-dang/new', '{broken');
    expect(drafts.read()).toBeNull();
  });
});
