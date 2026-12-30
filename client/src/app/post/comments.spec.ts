import { HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { answer, fill, find, logIn, provideApp } from '../../testing/app';
import { aMessage, aPost, JONAS, SANDRA } from '../../testing/data';
import type { Message } from '../api/types';
import { Notice } from '../ui/notice';
import { Comments } from './comments';
import { ReactionsStore } from './reactions';

describe('Comments', () => {
  beforeEach(() => TestBed.configureTestingModule({ providers: provideApp() }));
  afterEach(() => TestBed.inject(HttpTestingController).verify());

  async function open(comments: readonly Message[], next: number | null = null) {
    const post = aPost({ comments: comments.length, conversation: { comments, next } });
    TestBed.inject(ReactionsStore).learn([post], performance.now());
    const fixture = TestBed.createComponent(Comments);
    fixture.componentRef.setInput('post', post);
    await fixture.whenStable();
    const section = fixture.nativeElement as HTMLElement;
    const bodies = () => [...section.querySelectorAll('.body')].map((body) => body.textContent);
    const heading = () => find(section, 'h2').textContent.trim();
    return { section, bodies, heading, settle: () => fixture.whenStable() };
  }

  it('shows what everybody has said', async () => {
    const { section, bodies, heading } = await open([
      aMessage({ body: '<b>First!</b>' }),
      aMessage({ id: 2, author: SANDRA, body: 'Second' }),
    ]);
    expect(heading()).toBe('2 comments');
    expect(bodies()).toEqual(['<b>First!</b>', 'Second']);
    expect(find(section, 'li', 'Jonas Berg').textContent).toContain('🐻');
    expect(section.querySelector('form')).toBeNull();
    const link = find<HTMLAnchorElement>(section, 'p > a', 'Log in');
    expect(link.search).toBe('?next=%2Fpost%2F7%23comments');
  });

  it('sends a comment, with emoji for smileys', async () => {
    await logIn(SANDRA);
    const { section, bodies, heading, settle } = await open([]);
    expect(heading()).toBe('Nobody has said anything yet');
    fill(section, 'textarea', '  So nice :)  ');
    find(section, 'button', 'Send').click();
    const sent = await answer(
      'POST posts/7/comments',
      aMessage({ id: 3, body: 'So nice 🙂' }),
      201,
    );
    expect(sent.request.body).toEqual({ body: 'So nice 🙂' });
    await vi.waitFor(() => expect(bodies()).toEqual(['So nice 🙂']));
    await settle();
    expect(heading()).toBe('One comment');
    expect(find<HTMLTextAreaElement>(section, 'textarea').value).toBe('');
  });

  it('does not send nothing', async () => {
    await logIn(SANDRA);
    const { section } = await open([]);
    document.body.append(section);
    fill(section, 'textarea', '   ');
    find(section, 'button', 'Send').click();
    expect(document.activeElement?.tagName).toBe('TEXTAREA');
    section.remove();
  });

  it('keeps the text when it could not be sent', async () => {
    await logIn(SANDRA);
    const { section, bodies } = await open([]);
    fill(section, 'textarea', 'Important');
    find(section, 'button', 'Send').click();
    await answer('POST posts/7/comments', null, 429);
    const notice = TestBed.inject(Notice);
    await vi.waitFor(() => expect(notice.message()).toMatch(/^That was a bit much/));
    expect(bodies()).toEqual([]);
    expect(find<HTMLTextAreaElement>(section, 'textarea').value).toBe('Important');
  });

  it('removes only what the visitor may remove', async () => {
    await logIn(JONAS);
    const { section, bodies, heading, settle } = await open([
      aMessage({ removable: true }),
      aMessage({ id: 2, author: SANDRA, body: 'Second' }),
    ]);
    find(section, 'button', 'Remove').click();
    await answer('DELETE comments/1', null, 204);
    await vi.waitFor(() => expect(bodies()).toEqual(['Second']));
    await settle();
    expect(heading()).toBe('One comment');
  });

  it('shows more on demand, and nothing twice', async () => {
    await logIn(SANDRA);
    const { section, bodies } = await open([aMessage({ id: 1, body: 'one' })], 1);
    fill(section, 'textarea', 'mine');
    find(section, 'button', 'Send').click();
    await answer('POST posts/7/comments', aMessage({ id: 3, body: 'mine' }), 201);
    await vi.waitFor(() => expect(bodies()).toEqual(['one', 'mine']));

    find(section, 'button', 'Show more comments').click();
    await answer('GET posts/7/comments?after=1', {
      comments: [aMessage({ id: 2, body: 'two' }), aMessage({ id: 3, body: 'mine' })],
      next: null,
    });
    await vi.waitFor(() => expect(bodies()).toEqual(['one', 'two', 'mine']));
    expect(section.textContent).not.toContain('Show more');
  });
});
