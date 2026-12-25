import { HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Meta, Title } from '@angular/platform-browser';
import { answer, find, logIn, provideApp, visit } from '../../testing/app';
import { aPost, aStory, SANDRA } from '../../testing/data';
import { Notice } from '../ui/notice';

describe('the page of a post', () => {
  beforeEach(() => TestBed.configureTestingModule({ providers: provideApp() }));
  afterEach(() => TestBed.inject(HttpTestingController).verify());

  it('shows the post, and tells search engines about it', async () => {
    const { page } = await visit('/post/7', { 'GET posts/7': aPost() });
    expect(page.querySelector('h1')?.textContent.trim()).toBe('A week in Lisbon');
    expect(page.querySelector('app-story')?.innerHTML).toBe(
      '<p>It rained every single day. We loved it.</p>',
    );
    expect(TestBed.inject(Title).getTitle()).toBe('A week in Lisbon · Pantoum');
    expect(TestBed.inject(Meta).getTag('name=description')?.content).toBe(
      'It rained every single day.',
    );
  });

  it('leads to the neighbours', async () => {
    const { page, settle } = await visit('/post/7', {
      'GET posts/7': aPost({ older: { id: 5, title: 'Packing' }, newer: { id: 9, title: 'Home' } }),
    });
    expect(find<HTMLAnchorElement>(page, 'a[rel=next]').pathname).toBe('/post/9');
    const older = find<HTMLAnchorElement>(page, 'a[rel=prev]', 'Older Packing');

    // Looking at the link is enough to load the post.
    older.dispatchEvent(new Event('pointerenter'));
    await answer('GET posts/5', aPost({ id: 5, title: 'Packing', body: aStory('Socks!') }));
    older.click();
    await vi.waitFor(() => find(page.ownerDocument, 'h1', 'Packing'));
    await settle();
    expect(page.ownerDocument.querySelector('nav a[rel=prev]')).toBeNull();
    expect(page.ownerDocument.querySelector('app-story')?.innerHTML).toBe('<p>Socks!</p>');
  });

  it('lets only the author change it', async () => {
    const { page } = await visit('/post/7', { 'GET posts/7': aPost() });
    expect(page.textContent).not.toMatch(/Edit|Delete/);
    expect(page.querySelector('dialog')).toBeNull();
  });

  describe('for its author', () => {
    beforeEach(() => {
      // jsdom does not know how to open dialogs.
      HTMLDialogElement.prototype.showModal = function () {
        this.open = true;
      };
      HTMLDialogElement.prototype.close = function () {
        this.open = false;
      };
    });

    async function open() {
      await logIn(SANDRA);
      const { page, router, settle } = await visit('/post/7', {
        'GET posts/7': aPost({ mine: true }),
      });
      const navigate = vi.spyOn(router, 'navigateByUrl').mockResolvedValue(true);
      return { page, settle, navigate, dialog: find<HTMLDialogElement>(page, 'dialog') };
    }

    it('can be edited', async () => {
      const { page } = await open();
      expect(find<HTMLAnchorElement>(page, 'a', 'Edit').pathname).toBe('/post/7/edit');
    });

    it('asks before it deletes the post', async () => {
      const { page, dialog, navigate } = await open();
      expect(dialog.open).toBe(false);
      find(page, 'button', /^Delete$/).click();
      expect(dialog.open).toBe(true);

      find(dialog, 'button', 'Delete it').click();
      await answer('DELETE posts/7', null, 204);
      await vi.waitFor(() => expect(navigate).toHaveBeenCalledWith('/', { replaceUrl: true }));
      expect(TestBed.inject(Notice).message()).toBe('Your story is deleted.');
    });

    it('stays when it could not be deleted', async () => {
      const { page, dialog, navigate } = await open();
      find(page, 'button', /^Delete$/).click();
      find(dialog, 'button', 'Delete it').click();
      await answer('DELETE posts/7', null, 500);
      await vi.waitFor(() => expect(dialog.open).toBe(false));
      expect(TestBed.inject(Notice).message()).toBe('Something went wrong. Please try again.');
      expect(navigate).not.toHaveBeenCalled();
    });
  });
});
