import { HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Meta, Title } from '@angular/platform-browser';
import { UrlSegment } from '@angular/router';
import { answer, fill, find, logIn, provideApp, visit } from '../../testing/app';
import { aPage, aPicture, aProfile, JONAS, SANDRA, summaries } from '../../testing/data';
import type { Boxes, Profile } from '../api/types';
import { matchProfile } from '../app.routes';
import { PRESETS } from '../look/theme';
import { Session } from '../session/session';

describe('matchProfile', () => {
  const match = (...paths: string[]) => matchProfile(paths.map((path) => new UrlSegment(path, {})));

  it('finds the handle', () => {
    expect(match('@kate-hill')?.posParams?.['handle']?.path).toBe('kate-hill');
    expect(match('kate-hill')).toBeNull();
    expect(match('@kate-hill', 'more')).toBeNull();
    expect(match()).toBeNull();
  });
});

describe('the page of an author', () => {
  beforeEach(() => TestBed.configureTestingModule({ providers: provideApp() }));
  afterEach(() => TestBed.inject(HttpTestingController).verify());

  const open = (profile: Profile) =>
    visit('/@sandra-dang', {
      'GET users/sandra-dang': profile,
      'GET posts?author=sandra-dang': aPage(summaries(3, 1)),
    });

  it('says who it is, and shows the stories', async () => {
    const { page } = await open(
      aProfile({ blast: { text: 'Clear sky!', at: new Date().toISOString() } }),
    );
    const card = find(page, 'app-profile-card');
    expect(find(card, 'h1').textContent).toBe('Sandra Dang');
    expect(find(card, 'app-bubble').textContent).toMatch(/Clear sky!\s+just now/);
    expect(card.textContent).toContain('I look at the sky.');
    const facts = [...card.querySelectorAll('li')].map(({ textContent }) =>
      textContent.trim().replace(/\s+/g, ' '),
    );
    expect(facts).toEqual(['1 story', '2 likes', 'Here since March 2026']);
    expect(page.querySelectorAll('article')).toHaveLength(3);
    expect(page.querySelector('form:not([role])')).toBeNull();
    expect(TestBed.inject(Title).getTitle()).toBe('Sandra Dang · Pantoum');
    expect(TestBed.inject(Meta).getTag('name=description')?.content).toBe('I look at the sky.');
  });

  it('is arranged the way the author wants it', async () => {
    const { page } = await open(
      aProfile({
        boxes: {
          side: [
            { kind: 'note', text: 'Hello', color: 'yellow' },
            { kind: 'list', title: 'Films', items: [{ text: 'Amélie' }] },
          ],
          main: [{ kind: 'stories', title: 'What I wrote' }, { kind: 'guestbook' }],
        },
        guestbook: { entries: [], next: null },
      }),
    );
    expect(find(page, 'main').className).toBe('is-wide');
    const names = (column: string) =>
      [...find(page, `main > ${column}`).querySelectorAll('app-box > section')].map((box) =>
        box.getAttribute('aria-label'),
      );
    expect(names('.side')).toEqual(['Note', 'Films']);
    expect(names('.main')).toEqual(['What I wrote', 'Guestbook']);
    expect(find(page, 'h2', 'What I wrote').className).not.toContain('visually-hidden');
    expect(find<HTMLAnchorElement>(page, 'app-profile-card li a').hash).toBe('#stories');
  });

  it('has no second column that would be empty', async () => {
    const { page } = await open(aProfile());
    expect(find(page, 'main').className).toBe('');
    expect(find(page, 'h2', 'Stories').className).toContain('visually-hidden');
  });

  it('lets only the author blast', async () => {
    await logIn(SANDRA);
    const { page, settle } = await open(aProfile({ mine: true }));
    expect(find<HTMLAnchorElement>(page, 'app-profile-card a', 'Change').pathname).toBe('/me');
    fill(page, 'section form input', 'Hello world :)');
    find(page, 'button', 'Blast it').click();
    const blast = { text: 'Hello world 🙂', at: new Date().toISOString() };
    const sent = await answer('PATCH profile', aProfile({ mine: true, blast }));
    expect(sent.request.body).toEqual({ blast: 'Hello world 🙂' });
    await vi.waitFor(() => find(page, 'app-bubble', 'Hello world 🙂'));
    await settle();
    expect(find<HTMLInputElement>(page, 'section form input').value).toBe('');
  });
});

describe('the page to change a profile', () => {
  const guestbook = { entries: [], next: null };
  const friends = { people: [JONAS], next: null };

  beforeEach(() => {
    // jsdom does not know any of these.
    Object.assign(HTMLElement.prototype, {
      animate: vi.fn(),
      getAnimations: () => [],
      hidePopover: vi.fn(),
      scrollIntoView: vi.fn(),
      showPopover: vi.fn(),
    });
    TestBed.configureTestingModule({ providers: provideApp() });
  });

  afterEach(() => TestBed.inject(HttpTestingController).verify());

  async function open(changes: Partial<Profile> = {}) {
    await logIn(SANDRA);
    const { harness, page, router, settle } = await visit('/me', {
      'GET users/sandra-dang': aProfile({ mine: true, friends, guestbook, ...changes }),
    });
    const click = async (selector: string, text = '') => {
      find(page, selector, text).click();
      await settle();
    };
    /** Tells a menu of the toolbar that it is open, as only a browser could. */
    const openMenu = async (name: string) => {
      const event = Object.assign(new Event('toggle'), { newState: 'open' });
      find(page, `#menu-${name}`).dispatchEvent(event);
      await settle();
    };
    const names = () =>
      [...page.querySelectorAll('.column')].map((column) =>
        [...column.querySelectorAll('.handle')].map((handle) => handle.textContent.trim()),
      );
    return { harness, page, router, settle, click, openMenu, names };
  }

  const ABOUT = '[aria-label="Change what it says about me"]';

  it('is for users', async () => {
    const { router } = await visit('/me');
    expect(router.url).toBe('/login?next=%2Fme');
  });

  it('shows the result at once, and saves it', async () => {
    const { page, router, settle, click, openMenu } = await open();
    await click(ABOUT);
    fill(page, '#name', 'Sandra D.');
    fill(page, '#bio', 'New here');
    await click('button', 'Choose an emoji');
    await vi.waitFor(() => find(page, '[aria-label="grinning face"]'));
    await click('[aria-label="grinning face"]');
    const color = find<HTMLInputElement>(page, '[aria-label="Color of the avatar"]');
    color.value = '#112233';
    color.dispatchEvent(new Event('input'));
    await openMenu('look');
    await click('.presets button', 'Notebook');
    await openMenu('add');
    await click('.kinds button', 'Note');
    fill(page, 'app-box-form textarea', 'Hello :)');
    await settle();
    const card = find(page, 'form .card');
    expect(find(card, 'h1').textContent).toBe('Sandra D.');
    expect(card.textContent).toContain('New here');
    expect(find(card, 'app-avatar').textContent).toBe('😀');
    expect(card.className).toContain('lined');
    expect(find(page, 'app-note').textContent).toBe('Hello 🙂');

    const navigate = vi.spyOn(router, 'navigateByUrl').mockResolvedValue(true);
    find(page, 'button', 'Save my page').click();
    const profile = aProfile({ name: 'Sandra D.', avatar: { emoji: '😀', color: '#112233' } });
    const sent = await answer('PATCH profile', profile);
    expect(sent.request.body).toEqual({
      name: 'Sandra D.',
      bio: 'New here',
      avatar: { emoji: '😀', color: '#112233' },
      theme: PRESETS[0]?.theme,
      boxes: {
        side: [{ kind: 'note', text: 'Hello 🙂', color: 'yellow' }],
        main: [{ kind: 'stories' }],
      },
    });
    await vi.waitFor(() => expect(navigate).toHaveBeenCalledWith('/@sandra-dang'));
    expect(TestBed.inject(Session).user()).toEqual({
      name: 'Sandra D.',
      handle: 'sandra-dang',
      avatar: { emoji: '😀', color: '#112233' },
    });
  });

  it('shows boxes that the server does not know yet', async () => {
    const { page, click, openMenu, settle } = await open();
    await openMenu('add');
    await click('.kinds button', 'Guestbook');
    expect(find(page, 'app-box').textContent).toContain('Nobody has written anything yet.');
    await click('[aria-label="Remove Guestbook"]');
    await click('.kinds button', 'Friends');
    expect(find(page, 'app-box').textContent).toContain('Jonas Berg');
    await click('[aria-label="Remove Friends"]');
    await click('.kinds button', 'Photos');
    const field = find<HTMLInputElement>(page, 'app-box-form [type=file]');
    const files = [new File(['x'], 'a.gif', { type: 'image/gif' })];
    Object.defineProperty(field, 'files', { value: files });
    field.dispatchEvent(new Event('change'));
    await answer('POST pictures', aPicture({ id: 3 }), 201);
    await vi.waitFor(async () => {
      await settle();
      expect(find(page, 'app-photo-wall li img').getAttribute('src')).toContain('/3/');
    });
  });

  it('needs a name', async () => {
    const { page, settle, click } = await open();
    await click(ABOUT);
    fill(page, '#name', '');
    await click('form .buttons.end button', 'Done');
    expect(page.querySelector('#name')).toBeNull();
    await click('button', 'Save my page');
    await settle();
    expect(find(page, '#name-error').textContent).toBe('Please tell us your name.');
    expect(document.activeElement?.id).toBe('name');
  });

  it('is not saved with an empty box', async () => {
    const { page, click, openMenu, settle } = await open();
    await openMenu('add');
    await click('.kinds button', 'List');
    await click('app-box-form button', 'Done');
    expect(find(page, 'app-desk').textContent).toContain('This box is still empty.');
    await click('button', 'Save my page');
    await settle();
    expect(find(page, 'app-box-form [role=alert]').textContent).toBe(
      'There is nothing on this list yet.',
    );
  });

  it('says what the server does not like', async () => {
    const { page, click, settle } = await open();
    find(page, 'button', 'Save my page').click();
    const errors = { boxes: ['One of these pictures is not yours.'] };
    await answer('PATCH profile', { message: 'No.', errors }, 422);
    await vi.waitFor(() =>
      expect(find(page, '[role=alert]').textContent).toBe('One of these pictures is not yours.'),
    );
    await click(ABOUT);
    await settle();
    expect(find<HTMLInputElement>(page, '#name').value).toBe('Sandra Dang');
  });

  it('shows only one form at a time', async () => {
    const { page, click } = await open();
    await click(ABOUT);
    expect(find(page, ABOUT).getAttribute('aria-expanded')).toBe('true');
    await click('[aria-label="Change Stories"]');
    expect(page.querySelector('#name')).toBeNull();
    fill(page, 'app-box-form input', 'What I wrote');
    await click(ABOUT);
    expect(page.querySelector('app-box-form')).toBeNull();
    expect(find(page, '.column [aria-label="Move What I wrote"]')).toBeTruthy();
    await click(ABOUT);
    expect(page.querySelector('#name')).toBeNull();
  });

  it('has room for one guestbook', async () => {
    const boxes: Boxes = { side: [], main: [{ kind: 'stories' }, { kind: 'guestbook' }] };
    const { page, openMenu } = await open({ boxes, guestbook });
    await openMenu('add');
    const isDisabled = [...page.querySelectorAll<HTMLButtonElement>('.kinds button')].map(
      ({ disabled, textContent }) => [textContent.trim().split(/\s/)[0], disabled],
    );
    expect(isDisabled).toEqual([
      ['Note', false],
      ['List', false],
      ['Photos', false],
      ['Music', false],
      ['Guestbook', true],
      ['Friends', false],
    ]);
    expect(page.textContent).not.toContain('Your page is full.');
  });

  it('is full with twelve boxes', async () => {
    const note = { kind: 'note', text: 'Hi', color: 'red' } as const;
    const side = Array.from({ length: 11 }, () => note);
    const { page, openMenu } = await open({ boxes: { side, main: [{ kind: 'stories' }] } });
    await openMenu('add');
    expect(page.querySelectorAll('.kinds button:not(:disabled)')).toHaveLength(0);
    expect(page.textContent).toContain('Your page is full.');
  });

  it('takes steps back and forward', async () => {
    const { page, click, names, settle } = await open();
    const press = async (target: EventTarget, options: KeyboardEventInit) => {
      const event = new KeyboardEvent('keydown', { bubbles: true, cancelable: true, ...options });
      target.dispatchEvent(event);
      await settle();
      return event.defaultPrevented;
    };
    await click('[aria-label="Change Stories"]');
    fill(page, 'app-box-form input', 'Mine');
    await settle();
    // Fields have a history of their own.
    expect(await press(find(page, 'app-box-form input'), { key: 'z', ctrlKey: true })).toBe(false);
    expect(names()).toEqual([[], ['Mine']]);

    expect(await press(document.body, { key: 'z' })).toBe(false);
    expect(await press(document.body, { key: 'z', ctrlKey: true })).toBe(true);
    expect(names()).toEqual([[], ['Stories']]);
    expect(await press(document.body, { key: 'Z', metaKey: true, shiftKey: true })).toBe(true);
    expect(names()).toEqual([[], ['Mine']]);
    await click('[aria-label=Undo]');
    expect(names()).toEqual([[], ['Stories']]);
    expect(find<HTMLButtonElement>(page, '[aria-label=Undo]').disabled).toBe(true);
    expect(await press(document.body, { key: 'y', ctrlKey: true })).toBe(true);
    expect(names()).toEqual([[], ['Mine']]);
    expect(find<HTMLButtonElement>(page, '[aria-label=Redo]').disabled).toBe(true);
  });

  describe('when somebody leaves', () => {
    const question = 'You have not saved your page. Do you want to leave it?';
    const isWarning = () => {
      const event = new Event('beforeunload', { cancelable: true });
      window.dispatchEvent(event);
      return event.defaultPrevented;
    };

    it('does not ask if nothing has changed', async () => {
      const ask = vi.spyOn(window, 'confirm').mockReturnValue(false);
      const { click, harness, router } = await open();
      // Going there and back again is no change.
      await click('[aria-label="Move Stories"]');
      await click('[popover] button', 'To the side column');
      expect(isWarning()).toBe(true);
      await click('[aria-label=Undo]');
      expect(isWarning()).toBe(false);
      await harness.navigateByUrl('/not-found');
      expect(router.url).toBe('/not-found');
      expect(ask).not.toHaveBeenCalled();
    });

    it('asks if something would be lost', async () => {
      const ask = vi.spyOn(window, 'confirm').mockReturnValue(false);
      const { click, harness, router } = await open();
      await click('[popover] button', 'To the side column');
      await harness.navigateByUrl('/not-found');
      expect(ask).toHaveBeenCalledExactlyOnceWith(question);
      expect(router.url).toBe('/me');
      ask.mockReturnValue(true);
      await harness.navigateByUrl('/not-found');
      expect(router.url).toBe('/not-found');
      expect(isWarning()).toBe(false);
    });

    it('believes them if they want it as it was', async () => {
      const ask = vi.spyOn(window, 'confirm').mockReturnValue(false);
      const { click, page, router } = await open();
      await click('[popover] button', 'To the side column');
      find(page, 'button', 'Leave it as it was').click();
      await answer('GET users/sandra-dang', aProfile({ mine: true }));
      await answer('GET posts?author=sandra-dang', aPage([]));
      await vi.waitFor(() => expect(router.url).toBe('/@sandra-dang'));
      expect(ask).not.toHaveBeenCalled();
    });
  });
});
