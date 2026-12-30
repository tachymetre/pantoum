import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { answer, logIn, provideApp } from '../../testing/app';
import { aSummary, SANDRA } from '../../testing/data';
import { Notice } from '../ui/notice';
import { LikeButton } from './like-button';
import { ReactionsStore } from './reactions';

describe('LikeButton', () => {
  async function setUp({ likes = 1, liked = false } = {}) {
    TestBed.configureTestingModule({ providers: provideApp() });
    TestBed.inject(ReactionsStore).learn([aSummary({ likes, liked })], performance.now());
    const fixture = TestBed.createComponent(LikeButton);
    fixture.componentRef.setInput('post', 7);
    await fixture.whenStable();
    const button = (fixture.nativeElement as HTMLElement).querySelector('button');
    if (!button) throw new Error('There is no button.');
    return { button, settle: () => fixture.whenStable() };
  }
  const text = (button: Element) => button.textContent.trim().replace(/\s+/g, ' ');

  it('says how many people like a post, and whether you are one of them', async () => {
    const { button, settle } = await setUp({ likes: 2, liked: true });
    expect(text(button)).toBe('2 likes');
    expect(button.getAttribute('aria-pressed')).toBe('true');

    TestBed.inject(ReactionsStore).learn([aSummary({ likes: 1, liked: false })], performance.now());
    await settle();
    expect(text(button)).toBe('1 like');
    expect(button.getAttribute('aria-pressed')).toBe('false');
  });

  it('counts at once, and waits for the server before the next click', async () => {
    const { button, settle } = await setUp();
    await logIn(SANDRA);
    button.click();
    await settle();
    expect(text(button)).toBe('2 likes');
    expect(button.disabled).toBe(true);

    // Somebody else was faster.
    await answer('PUT posts/7/like', { likes: 3, liked: true });
    await vi.waitFor(() => expect(button.disabled).toBe(false));
    expect(text(button)).toBe('3 likes');

    button.click();
    await answer('DELETE posts/7/like', { likes: 2, liked: false });
    await vi.waitFor(() => expect(text(button)).toBe('2 likes'));
  });

  it('takes it back when the server refuses, and says why', async () => {
    const { button } = await setUp();
    await logIn(SANDRA);
    button.click();
    await answer('PUT posts/7/like', null, 404);
    await vi.waitFor(() => expect(text(button)).toBe('1 like'));
    expect(TestBed.inject(Notice).message()).toBe('This is gone. Maybe its author has deleted it.');
  });

  it('asks guests to log in first', async () => {
    const { button } = await setUp();
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    button.click();
    expect(navigate).toHaveBeenCalledWith(['/login'], { queryParams: { next: '/' } });
    expect(text(button)).toBe('1 like');
  });
});
