import { HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { answer, find, logIn, provideApp, request, visit } from '../../testing/app';
import { aPage, aPost, aProfile, JONAS, SANDRA } from '../../testing/data';
import { Notice } from '../ui/notice';
import { FriendButton } from './friend-button';
import { FriendsStore } from './friends-store';

describe('FriendButton', () => {
  beforeEach(() => TestBed.configureTestingModule({ providers: provideApp() }));
  afterEach(() => TestBed.inject(HttpTestingController).verify());

  async function setUp(isFriend: boolean) {
    TestBed.inject(FriendsStore).learn('jonas-berg', isFriend, performance.now());
    const fixture = TestBed.createComponent(FriendButton);
    fixture.componentRef.setInput('handle', 'jonas-berg');
    await fixture.whenStable();
    const button = find<HTMLButtonElement>(fixture.nativeElement as HTMLElement, 'button');
    const text = () => button.textContent.trim();
    return { button, text, settle: () => fixture.whenStable() };
  }

  it('adds somebody at once, and waits for the server before the next click', async () => {
    const { button, settle, text } = await setUp(false);
    await logIn(SANDRA);
    expect(text()).toBe('Add as friend');
    button.click();
    await settle();
    expect(text()).toBe('Your friend');
    expect(button.title).toBe('Remove from your friends');
    expect(button.disabled).toBe(true);
    await answer('PUT friends/jonas-berg', null, 204);
    await vi.waitFor(() => expect(button.disabled).toBe(false));
    expect(text()).toBe('Your friend');

    button.click();
    await answer('DELETE friends/jonas-berg', null, 204);
    await vi.waitFor(() => expect(text()).toBe('Add as friend'));
  });

  it('takes it back when the server refuses, and says why', async () => {
    const { button, text } = await setUp(true);
    await logIn(SANDRA);
    button.click();
    await answer('DELETE friends/jonas-berg', null, 502);
    await vi.waitFor(() => expect(TestBed.inject(Notice).message()).toMatch(/cannot be reached/));
    expect(text()).toBe('Your friend');
  });

  it('asks guests to log in first', async () => {
    const { button, text } = await setUp(false);
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    button.click();
    expect(navigate).toHaveBeenCalledWith(['/login'], { queryParams: { next: '/' } });
    expect(text()).toBe('Add as friend');
  });

  it('says the same on every page', async () => {
    await logIn(SANDRA);
    const { harness, page, settle } = await visit('/post/7', {
      'GET posts/7': aPost({ author: JONAS, isByFriend: true }),
    });
    find(page, 'app-byline button', 'Your friend').click();
    await answer('DELETE friends/jonas-berg', null, 204);
    await vi.waitFor(() => find(page, 'app-byline button', 'Add as friend'));
    await settle();

    // What the server says there is newer than what the visitor saw here.
    const done = harness.navigateByUrl('/@jonas-berg');
    await answer('GET users/jonas-berg', aProfile({ ...JONAS, isFriend: true }));
    await answer('GET posts?author=jonas-berg', aPage([]));
    await done;
    await settle();
    find(document, 'app-profile-card button', 'Your friend');
  });

  it('is not impressed by an answer from before the click', async () => {
    await logIn(SANDRA);
    const { harness, page, settle } = await visit('/post/7', {
      'GET posts/7': aPost({ author: JONAS, isByFriend: false }),
    });
    const done = harness.navigateByUrl('/@jonas-berg');
    await answer('GET posts?author=jonas-berg', aPage([]));
    const profile = await request('GET users/jonas-berg');
    find(page, 'app-byline button', 'Add as friend').click();
    await answer('PUT friends/jonas-berg', null, 204);
    await vi.waitFor(() => find(page, 'app-byline button:enabled', 'Your friend'));

    profile.flush(aProfile({ ...JONAS, isFriend: false }));
    await done;
    await settle();
    find(document, 'app-profile-card button', 'Your friend');
  });

  it('is not for oneself', async () => {
    await logIn(SANDRA);
    const story = await visit('/post/7', { 'GET posts/7': aPost({ mine: true }) });
    expect(story.page.querySelector('app-friend-button')).toBeNull();
    const done = story.harness.navigateByUrl('/@sandra-dang');
    await answer('GET users/sandra-dang', aProfile({ mine: true }));
    await answer('GET posts?author=sandra-dang', aPage([]));
    await done;
    await story.settle();
    expect(document.querySelector('app-profile-card')).not.toBeNull();
    expect(document.querySelector('app-friend-button')).toBeNull();
  });
});
