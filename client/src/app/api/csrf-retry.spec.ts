import { HttpClient } from '@angular/common/http';
import { HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';
import { answer, provideApp } from '../../testing/app';

describe('csrfRetry', () => {
  beforeEach(() => TestBed.configureTestingModule({ providers: provideApp() }));
  afterEach(() => TestBed.inject(HttpTestingController).verify());

  const send = () => firstValueFrom(TestBed.inject(HttpClient).put('/api/v1/posts/7/like', null));

  it('gets a new token and tries again when the old one has expired', async () => {
    const result = send();
    await answer('PUT posts/7/like', null, 419);
    await answer('GET csrf-cookie', null, 204);
    await answer('PUT posts/7/like', { likes: 1, liked: true });
    expect(await result).toEqual({ likes: 1, liked: true });
  });

  it('gives up if the new token does not help', async () => {
    const result = send();
    const failed = expect(result).rejects.toMatchObject({ status: 419 });
    await answer('PUT posts/7/like', null, 419);
    await answer('GET csrf-cookie', null, 204);
    await answer('PUT posts/7/like', null, 419);
    await failed;
  });

  it('leaves other errors alone', async () => {
    const result = send();
    const failed = expect(result).rejects.toMatchObject({ status: 403 });
    await answer('PUT posts/7/like', null, 403);
    await failed;
  });
});
