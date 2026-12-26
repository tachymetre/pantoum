import { TestBed } from '@angular/core/testing';
import { find, provideApp } from '../../testing/app';
import { aStory } from '../../testing/data';
import { Notice } from '../ui/notice';
import type { PlayerAttrs, StoryDocument } from './document';
import { Players } from './players';
import { Story } from './story';

describe('a story', () => {
  beforeEach(() => TestBed.configureTestingModule({ providers: provideApp() }));
  afterEach(() => {
    document.getElementById('font-hand')?.remove();
  });

  const withPlayer = (attrs: Partial<PlayerAttrs> = {}): StoryDocument => ({
    type: 'doc',
    content: [
      ...aStory('Listen!').content,
      {
        type: 'player',
        attrs: { source: 'youtube/dQw4w9WgXcQ', look: 'turntable', title: 'Hello', ...attrs },
      },
    ],
  });

  async function show(story: StoryDocument) {
    const fixture = TestBed.createComponent(Story);
    fixture.componentRef.setInput('document', story);
    await fixture.whenStable();
    const host = fixture.nativeElement as HTMLElement;
    return {
      host,
      settle: () => fixture.whenStable(),
      change: async (story: StoryDocument) => {
        fixture.componentRef.setInput('document', story);
        await fixture.whenStable();
      },
      screen: () => host.querySelector('iframe'),
    };
  }

  it('does not load anything for players if there are none', async () => {
    const { host } = await show(aStory('Once upon a time'));
    expect(host.innerHTML).toBe('<p>Once upon a time</p>');
    expect(TestBed.inject(Players).kit()).toBeUndefined();
  });

  it('waits for what it needs', async () => {
    const { host, change } = await show(aStory('Once upon a time'));
    await change(withPlayer());
    expect(host.querySelector('p')?.textContent).toBe('Listen!');
    expect(find(host, 'figure').className).toBe('player turntable');
  });

  it('plays when somebody clicks on a player, wherever that is', async () => {
    const { host, settle, screen } = await show(withPlayer());
    find(host, 'p').click();
    await settle();
    expect(screen()).toBeNull();

    find(host, '.parts').click();
    await vi.waitFor(() => expect(screen()).not.toBeNull());
    // Only the button stops it.
    find(host, '.parts').click();
    await settle();
    expect(screen()).not.toBeNull();
    find(host, 'button', 'Stop').click();
    await vi.waitFor(() => expect(screen()).toBeNull());
  });

  it('lets a link be a link', async () => {
    const { host, settle, screen } = await show(withPlayer());
    const link = find(host, 'figure a', 'Hello');
    link.addEventListener('click', (event) => event.preventDefault());
    link.click();
    await settle();
    expect(screen()).toBeNull();
  });

  it('says when a player could not be loaded', async () => {
    const { host, screen } = await show(withPlayer());
    vi.spyOn(TestBed.inject(Players), 'load').mockRejectedValue(new Error('offline'));
    find(host, 'button', 'Play from YouTube').click();
    await vi.waitFor(() =>
      expect(TestBed.inject(Notice).message()).toBe('Something went wrong. Please try again.'),
    );
    expect(screen()).toBeNull();
  });

  it.each([
    ['a cassette', withPlayer({ look: 'cassette' }), true],
    ['a record player', withPlayer(), false],
    ['nothing but text', aStory('Hello'), false],
  ])('has handwriting if there is %s: %s', async (_, story, isHandwritten) => {
    await show(story);
    expect(document.getElementById('font-hand') !== null).toBe(isHandwritten);
  });
});
