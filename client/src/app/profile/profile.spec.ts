import { HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Meta, Title } from '@angular/platform-browser';
import { UrlSegment } from '@angular/router';
import { answer, fill, find, logIn, provideApp, visit } from '../../testing/app';
import { aProfile, SANDRA, summaries } from '../../testing/data';
import type { Profile } from '../api/types';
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
      'GET posts?author=sandra-dang': { posts: summaries(3, 1), next: null },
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
  beforeEach(() => TestBed.configureTestingModule({ providers: provideApp() }));
  afterEach(() => TestBed.inject(HttpTestingController).verify());

  async function open() {
    await logIn(SANDRA);
    const { page, router, settle } = await visit('/me', {
      'GET users/sandra-dang': aProfile({ mine: true }),
    });
    const navigate = vi.spyOn(router, 'navigateByUrl').mockResolvedValue(true);
    return { page, navigate, settle };
  }

  it('is for users', async () => {
    const { router } = await visit('/me');
    expect(router.url).toBe('/login?next=%2Fme');
  });

  it('shows the result at once, and saves it', async () => {
    const { page, navigate, settle } = await open();
    fill(page, '#name', 'Sandra D.');
    fill(page, '#bio', 'New here');
    find(page, 'button', 'Choose an emoji').click();
    await vi.waitFor(() => find(page, '[aria-label="grinning face"]'));
    find(page, '[aria-label="grinning face"]').click();
    const color = find<HTMLInputElement>(page, '[aria-label="Color of the avatar"]');
    color.value = '#112233';
    color.dispatchEvent(new Event('input'));
    find(page, '.presets button', 'Notebook').click();
    await settle();
    const preview = find(page, '[aria-label=Preview]');
    expect(find(preview, 'h1').textContent).toBe('Sandra D.');
    expect(preview.textContent).toContain('New here');
    expect(find(preview, 'app-avatar').textContent).toBe('😀');
    expect(preview.className).toContain('lined');

    find(page, 'button', 'Save my page').click();
    const profile = aProfile({ name: 'Sandra D.', avatar: { emoji: '😀', color: '#112233' } });
    const sent = await answer('PATCH profile', profile);
    expect(sent.request.body).toEqual({
      name: 'Sandra D.',
      bio: 'New here',
      avatar: { emoji: '😀', color: '#112233' },
      theme: PRESETS[0]?.theme,
    });
    await vi.waitFor(() => expect(navigate).toHaveBeenCalledWith('/@sandra-dang'));
    expect(TestBed.inject(Session).user()).toEqual({
      name: 'Sandra D.',
      handle: 'sandra-dang',
      avatar: { emoji: '😀', color: '#112233' },
    });
  });

  it('needs a name', async () => {
    const { page, settle } = await open();
    fill(page, '#name', '');
    find(page, 'button', 'Save my page').click();
    await settle();
    expect(find(page, '#name-error').textContent).toBe('Please tell us your name.');
  });
});
