import { HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { answer, fill, find, logIn, provideApp, visit } from '../../testing/app';
import { aPost, aStory, SANDRA } from '../../testing/data';
import type { PostDraft } from '../api/types';
import { Notice } from '../ui/notice';
import { Drafts } from './drafts';

/** jsdom does not know how to open panels. */
const toggled = (newState: string) => Object.assign(new Event('toggle'), { newState });

describe('the page to write', () => {
  beforeEach(() => {
    localStorage.clear();
    Object.assign(HTMLElement.prototype, {
      hidePopover(this: HTMLElement) {
        this.dispatchEvent(toggled('closed'));
      },
    });
    // jsdom has no layout, but the editor wants to scroll to the cursor.
    Range.prototype.getClientRects = () => [] as unknown as DOMRectList;
    Range.prototype.getBoundingClientRect = () => new DOMRect();
    TestBed.configureTestingModule({ providers: provideApp() });
  });
  afterEach(() => TestBed.inject(HttpTestingController).verify());

  async function open(url = '/write', answers = {}) {
    await logIn(SANDRA);
    const { page, router, settle } = await visit(url, answers);
    const story = await vi.waitFor(() => find(page, '[role=textbox]'));
    await settle();
    const navigate = vi.spyOn(router, 'navigate').mockResolvedValue(true);
    /** Pasting works in jsdom, typing does not. */
    const write = (text: string, type = 'text/plain') => {
      const event = new Event('paste', { bubbles: true, cancelable: true });
      const getData = (wanted: string) => (wanted === type ? text : '');
      Object.assign(event, { clipboardData: { getData, files: [] } });
      story.dispatchEvent(event);
    };
    return { page, story, navigate, settle, write };
  }

  it('is for people who are logged in', async () => {
    const { router } = await visit('/write');
    expect(router.url).toBe('/login?next=%2Fwrite');
  });

  it('publishes a story and shows it', async () => {
    const { page, navigate, write } = await open();
    fill(page, '#title', ' Hello ');
    fill(page, '#tags', ' travel, ,Đà Nẵng,');
    write('World');
    find(page, 'button', 'Publish').click();
    const sent = await answer('POST posts', aPost({ id: 8 }), 201);
    expect(sent.request.body).toEqual({
      title: 'Hello',
      body: aStory('World'),
      theme: null,
      tags: ['travel', 'Đà Nẵng'],
    });
    await vi.waitFor(() =>
      expect(navigate).toHaveBeenCalledWith(['/post', 8], { replaceUrl: true }),
    );
  });

  it('changes a story', async () => {
    const { page, story, navigate } = await open('/post/7/edit', {
      'GET posts/7': aPost({ mine: true }),
    });
    expect(find(page, 'h1').textContent).toBe('Edit your story');
    expect(find<HTMLTextAreaElement>(page, '#title').value).toBe('A week in Lisbon');
    expect(story.innerHTML).toBe('<p>It rained every single day. We loved it.</p>');
    fill(page, '#title', 'Two weeks in Lisbon');
    find(page, 'button', 'Save the changes').click();
    const sent = await answer('PUT posts/7', aPost());
    expect(sent.request.body).toEqual({
      title: 'Two weeks in Lisbon',
      body: aPost().body,
      theme: null,
      tags: ['travel'],
    });
    await vi.waitFor(() => expect(navigate).toHaveBeenCalled());
  });

  it('needs a title', async () => {
    const { page, write, settle } = await open();
    write('World');
    find(page, 'button', 'Publish').click();
    await settle();
    expect(find(page, '#title-error').textContent).toBe('Your story needs a title.');
    expect(document.activeElement?.id).toBe('title');
  });

  it('shows what the server does not like', async () => {
    const { page } = await open();
    fill(page, '#title', 'Hello');
    fill(page, '#tags', 'a, b');
    find(page, 'button', 'Publish').click();
    await answer(
      'POST posts',
      { errors: { 'tags.1': ['This tag is odd.'], body: ['There is nothing to read yet.'] } },
      422,
    );
    await vi.waitFor(() => expect(find(page, '#tags-error').textContent).toBe('This tag is odd.'));
    expect(find(page, '[role=alert]').textContent).toBe('There is nothing to read yet.');
    expect(find<HTMLTextAreaElement>(page, '#title').value).toBe('Hello');
  });

  it('has buttons for the text with the cursor', async () => {
    const { page, story, write, settle } = await open();
    find(page, '[aria-label^=Bold]').click();
    await settle();
    expect(find(page, '[aria-label^=Bold]').getAttribute('aria-pressed')).toBe('true');
    write('World');
    await settle();
    expect(story.innerHTML).toContain('World');
    find(page, '[aria-label="List"]').click();
    await settle();
    expect(find(story, 'ul li').textContent).toBe('World');
    find(page, '[aria-label^=Undo]').click();
    await settle();
    expect(story.querySelector('ul')).toBeNull();
  });

  it('has menus that say what is chosen', async () => {
    const { page } = await open();
    const menus = ['Kind of text', 'Link', 'Look'].map((title) => find(page, `[title="${title}"]`));
    // The last one has the same text on it, and nobody wants to hear that twice.
    expect(menus.map((menu) => menu.getAttribute('aria-label'))).toEqual([
      'Kind of text: Text',
      'Link',
      'Look',
    ]);
  });

  describe('has music and videos', () => {
    const address = 'https://youtu.be/dQw4w9WgXcQ?t=42';
    const ASKING = 'GET recordings/youtube/dQw4w9WgXcQ';
    const NAME = { title: 'Never Gonna Give You Up', artist: 'Rick Astley' };
    const TRACK = 'track/4uLU6hMCjMI75M1A2tKUQC';
    /** Tells the app what a song is called. It takes a moment until that is on the player. */
    const tell = async (...[what, name, status]: Parameters<typeof answer>) => {
      await answer(what, name, status);
      await new Promise((resolve) => setTimeout(resolve));
    };
    const publish = async (page: HTMLElement) => {
      fill(page, '#title', 'Song of the day');
      find(page, 'button', 'Publish').click();
      const { request } = await answer('POST posts', aPost({ id: 8 }), 201);
      return (request.body as PostDraft).body.content;
    };

    it('when somebody pastes an address', async () => {
      const { page, story, write, settle } = await open();
      write(address);
      await settle();
      expect(find(story, 'figure').className).toBe('player television ProseMirror-selectednode');
      // Whoever has just added it can dress it now.
      const panel = find(page, 'app-figure-panel');
      expect(panel.ariaLabel ?? panel.getAttribute('aria-label')).toBe('Music or video');
      await tell(ASKING, NAME);
      await settle();
      expect(find(story, '.name').textContent).toBe('Never Gonna Give You Up');
      expect(find(story, '.artist').textContent).toBe('Rick Astley');
      expect(find<HTMLInputElement>(panel, '[name=title]').value).toBe('Never Gonna Give You Up');
      expect(find(page, 'app-composer [aria-live]').textContent).toBe(
        'This is Never Gonna Give You Up by Rick Astley.',
      );
      // Of course, it can have any other name.
      fill(panel, '[name=title]', ' Our song ');
      expect(find(story, '.name').textContent).toBe('Our song');
      find(panel, '[name=title]').dispatchEvent(new Event('change'));
      const device = find(panel, '[title=Device]');
      expect(device.getAttribute('aria-label')).toBe('Device: television');
      device.click();
      find(panel, '[popover]').dispatchEvent(toggled('open'));
      await settle();
      find(panel, 'button', 'record player').click();
      await settle();
      expect(find<HTMLInputElement>(panel, '[name=width]').value).toBe('70');
      find(panel, '[aria-label^="On the right"]').click();
      expect(await publish(page)).toEqual([
        {
          type: 'player',
          attrs: {
            source: 'youtube/dQw4w9WgXcQ',
            start: 42,
            look: 'turntable',
            title: 'Our song',
            artist: 'Rick Astley',
            width: 45,
            align: 'right',
          },
        },
        { type: 'paragraph' },
      ]);
    });

    it('one below the other', async () => {
      const { page, write } = await open();
      write(address);
      write(`https://open.spotify.com/${TRACK}`);
      // The first one takes its time.
      await tell(`GET recordings/spotify/${TRACK}`, { title: 'Rain', artist: null });
      await tell(ASKING, NAME);
      expect(await publish(page)).toMatchObject([
        { type: 'player', attrs: { look: 'television', ...NAME } },
        { type: 'player', attrs: { look: 'turntable', title: 'Rain' } },
        { type: 'paragraph' },
      ]);
    });

    it('in the code of another page', async () => {
      const { story, write, settle } = await open();
      write(
        '<p>Listen:</p><iframe src="https://www.youtube.com/embed/dQw4w9WgXcQ"></iframe>',
        'text/html',
      );
      await tell(ASKING, NAME);
      await settle();
      expect(story.textContent).toContain('Listen:');
      expect(find(story, '.player .name').textContent).toBe('Never Gonna Give You Up');
    });

    it('and leaves the name to authors who have begun to write it', async () => {
      const { page, story, write, settle } = await open();
      const field = (name: string) =>
        find<HTMLInputElement>(page, `app-figure-panel [name=${name}]`);
      const names = () => [...story.querySelectorAll('.name')].map((name) => name.textContent);
      write(address);
      await settle();
      fill(page, 'app-figure-panel [name=title]', 'Ou');
      await tell(ASKING, NAME);
      await settle();
      expect(names()).toEqual(['Ou']);
      expect(field('title').value).toBe('Ou');
      field('title').dispatchEvent(new Event('change'));

      for (const isDone of [false, true]) {
        write(`https://open.spotify.com/${TRACK}`);
        await settle();
        fill(page, 'app-figure-panel [name=artist]', 'Us');
        if (isDone) field('artist').dispatchEvent(new Event('change'));
        await tell(`GET recordings/spotify/${TRACK}`, NAME);
        await settle();
        expect(names().at(-1)).toBe('Music');
        expect(field('artist').value).toBe('Us');
      }
    });

    it('and takes them back in one step', async () => {
      const { page, story, write, settle } = await open();
      write(address);
      await tell(ASKING, NAME);
      await settle();
      find(page, '[aria-label^=Undo]').click();
      await settle();
      expect(story.querySelector('figure')).toBeNull();
      find(page, '[aria-label^=Redo]').click();
      await settle();
      expect(find(story, '.name').textContent).toBe('Never Gonna Give You Up');
    });

    it('that have no name if nobody knows it', async () => {
      const { page, story, write, settle } = await open();
      const notice = TestBed.inject(Notice);
      write(address);
      await tell(ASKING, null, 502);
      await settle();
      expect(find(story, '.name').textContent).toBe('A video');
      expect(notice.message()).toBe('');
      expect(find(page, 'app-composer [aria-live]').textContent).toBe('');

      write(address);
      await tell(ASKING, null, 404);
      expect(notice.message()).toBe(
        'YouTube does not let anybody play this here. Maybe it is private, or gone.',
      );
      write(`https://open.spotify.com/${TRACK}`);
      await tell(`GET recordings/spotify/${TRACK}`, null, 404);
      expect(notice.message()).toContain('Spotify does not let anybody play this here.');
    });

    it('whose names are of no interest any more', async () => {
      const { page, story, write, settle } = await open();
      write(address);
      await settle();
      find(page, '[aria-label^=Undo]').click();
      await tell(ASKING, NAME);
      await settle();
      expect(story.querySelector('figure')).toBeNull();
      expect(find(page, 'app-composer [aria-live]').textContent).toBe('');
    });

    it('but not in the middle of a text', async () => {
      const { page, story, write } = await open();
      write('Listen to ');
      write(address);
      expect(story.querySelector('figure')).toBeNull();
      expect(await publish(page)).toEqual(aStory(`Listen to ${address}`).content);
    });

    it('and tells when an address does not lead to any', async () => {
      const { page, story, settle } = await open();
      find(page, '#menu-player').dispatchEvent(toggled('open'));
      await settle();
      const panel = find(page, '#menu-player');
      fill(panel, 'input', 'example.com');
      find(panel, 'button', 'Add it').click();
      await settle();
      expect(find(panel, '[role=alert]').textContent).toBe(
        'Only songs and videos on YouTube or Spotify can play here.',
      );
      fill(panel, 'input', `open.spotify.com/${TRACK}`);
      await settle();
      expect(panel.querySelector('[role=alert]')).toBeNull();
      find(panel, 'button', 'Add it').click();
      await tell(`GET recordings/spotify/${TRACK}`, NAME);
      await settle();
      expect(find(story, 'figure').className).toContain('player turntable');
      expect(find(story, '.name').textContent).toBe('Never Gonna Give You Up');
      // Nobody plays anything while they write.
      expect(find<HTMLButtonElement>(story, 'figure button').tabIndex).toBe(-1);
    });
  });

  describe('keeps drafts', () => {
    const draft = {
      title: 'Unfinished',
      body: aStory('So I was'),
      theme: null,
      pictures: [],
      tags: 'x',
    };

    it('and saves them when somebody pauses', async () => {
      const { page, write, settle } = await open();
      vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
      fill(page, '#title', 'Unfinished');
      write('So I was');
      fill(page, '#tags', 'x');
      expect(TestBed.inject(Drafts).read()).toBeNull();
      vi.advanceTimersByTime(800);
      vi.useRealTimers();
      expect(TestBed.inject(Drafts).read()).toMatchObject(draft);
      await settle();
      expect(find(page, '.status').textContent).toBe('Draft saved on this computer');
    });

    it('and saves them when the window is closed', async () => {
      const { page, write } = await open();
      fill(page, '#title', 'Unfinished');
      write('So I was');
      window.dispatchEvent(new Event('pagehide'));
      expect(TestBed.inject(Drafts).read()).toMatchObject({ title: 'Unfinished' });
    });

    it('and goes on with them, or starts over', async () => {
      await logIn(SANDRA);
      TestBed.inject(Drafts).save(draft);
      const { page, story, settle } = await open();
      expect(find<HTMLTextAreaElement>(page, '#title').value).toBe('Unfinished');
      expect(find<HTMLInputElement>(page, '#tags').value).toBe('x');
      expect(story.textContent).toBe('So I was');
      expect(find(page, '.draft').textContent).toContain('This is your draft from just now.');

      find(page, 'button', 'Start over').click();
      await settle();
      expect(find<HTMLTextAreaElement>(page, '#title').value).toBe('');
      expect(story.textContent).toBe('');
      expect(page.querySelector('.draft')).toBeNull();
      expect(TestBed.inject(Drafts).read()).toBeNull();
    });

    it('until they are published', async () => {
      await logIn(SANDRA);
      TestBed.inject(Drafts).save(draft);
      const { page, navigate } = await open();
      find(page, 'button', 'Publish').click();
      await answer('POST posts', aPost({ id: 8 }), 201);
      await vi.waitFor(() => expect(navigate).toHaveBeenCalled());
      expect(TestBed.inject(Drafts).read()).toBeNull();
    });
  });
});
