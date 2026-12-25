import { HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { answer, fill, find, logIn, provideApp, visit } from '../../testing/app';
import { aPost, SANDRA } from '../../testing/data';

describe('the page to write', () => {
  beforeEach(() => TestBed.configureTestingModule({ providers: provideApp() }));
  afterEach(() => TestBed.inject(HttpTestingController).verify());

  it('is for people who are logged in', async () => {
    const { router } = await visit('/write');
    expect(router.url).toBe('/login?next=%2Fwrite');
  });

  it('publishes a story and shows it', async () => {
    await logIn(SANDRA);
    const { page, router } = await visit('/write');
    const navigate = vi.spyOn(router, 'navigate').mockResolvedValue(true);
    fill(page, '#title', 'Hello');
    fill(page, '#body', 'World');
    fill(page, '#tags', ' travel, ,Đà Nẵng,');
    find<HTMLButtonElement>(page, 'button', 'Publish').click();
    const sent = await answer('POST posts', aPost({ id: 8 }), 201);
    expect(sent.request.body).toEqual({
      title: 'Hello',
      body: 'World',
      tags: ['travel', 'Đà Nẵng'],
    });
    await vi.waitFor(() =>
      expect(navigate).toHaveBeenCalledWith(['/post', 8], { replaceUrl: true }),
    );
  });

  it('changes a story', async () => {
    await logIn(SANDRA);
    const { page, router } = await visit('/post/7/edit', { 'GET posts/7': aPost({ mine: true }) });
    const navigate = vi.spyOn(router, 'navigate').mockResolvedValue(true);
    expect(find(page, 'h1').textContent).toBe('Edit your story');
    expect(find<HTMLInputElement>(page, '#title').value).toBe('A week in Lisbon');
    fill(page, '#title', 'Two weeks in Lisbon');
    find<HTMLButtonElement>(page, 'button', 'Save the changes').click();
    const sent = await answer('PUT posts/7', aPost());
    expect(sent.request.body).toMatchObject({ title: 'Two weeks in Lisbon', tags: ['travel'] });
    await vi.waitFor(() => expect(navigate).toHaveBeenCalled());
  });

  it('shows what the server does not like about a tag', async () => {
    await logIn(SANDRA);
    const { page } = await visit('/write');
    fill(page, '#title', 'Hello');
    fill(page, '#body', 'World');
    fill(page, '#tags', 'a, b');
    find<HTMLButtonElement>(page, 'button', 'Publish').click();
    await answer('POST posts', { errors: { 'tags.1': ['This tag is odd.'] } }, 422);
    await vi.waitFor(() => expect(find(page, '#tags-error').textContent).toBe('This tag is odd.'));
    expect(find<HTMLInputElement>(page, '#title').value).toBe('Hello');
  });
});
