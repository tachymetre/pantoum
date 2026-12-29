import * as fc from 'fast-check';
import { playerFor, recordingAt } from './player';

describe('recordingAt', () => {
  it.each([
    'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
    'http://www.youtube.com/watch?v=dQw4w9WgXcQ',
    'https://youtube.com/watch?v=dQw4w9WgXcQ&feature=share',
    'https://m.youtube.com/watch?list=PL123&v=dQw4w9WgXcQ',
    'https://music.youtube.com/watch?v=dQw4w9WgXcQ&si=abc',
    'https://youtu.be/dQw4w9WgXcQ?si=abc',
    ' https://youtu.be/dQw4w9WgXcQ\n',
    'https://www.youtube.com/shorts/dQw4w9WgXcQ',
    'https://www.youtube.com/live/dQw4w9WgXcQ?si=abc',
    'https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ',
    '<iframe width="560" height="315" src="https://www.youtube.com/embed/dQw4w9WgXcQ?si=abc" title="YouTube video player" allowfullscreen></iframe>',
  ])('knows %s', (address) => {
    expect(recordingAt(address)).toEqual({ source: 'youtube/dQw4w9WgXcQ' });
  });

  it.each([
    ['https://open.spotify.com/track/4uLU6hMCjMI75M1A2tKUQC', 'track'],
    ['https://open.spotify.com/intl-de/album/4uLU6hMCjMI75M1A2tKUQC?si=x', 'album'],
    ['https://open.spotify.com/playlist/4uLU6hMCjMI75M1A2tKUQC', 'playlist'],
    ['https://open.spotify.com/artist/4uLU6hMCjMI75M1A2tKUQC', 'artist'],
    ['https://open.spotify.com/show/4uLU6hMCjMI75M1A2tKUQC', 'show'],
    ['https://open.spotify.com/episode/4uLU6hMCjMI75M1A2tKUQC#a', 'episode'],
    [
      '<iframe style="border-radius:12px" src="https://open.spotify.com/embed/track/4uLU6hMCjMI75M1A2tKUQC?utm_source=generator" width="100%" height="352"></iframe>',
      'track',
    ],
  ])('knows %s', (address, kind) => {
    expect(recordingAt(address)).toEqual({ source: `spotify/${kind}/4uLU6hMCjMI75M1A2tKUQC` });
  });

  it.each([
    ['https://youtu.be/dQw4w9WgXcQ?t=42', 42],
    ['https://youtu.be/dQw4w9WgXcQ?si=abc&t=42s', 42],
    ['https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=1m30s', 90],
    ['https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=1h2m3s&pp=x', 3723],
    ['https://www.youtube.com/watch?v=dQw4w9WgXcQ#t=2m', 120],
    ['https://www.youtube.com/embed/dQw4w9WgXcQ?start=7', 7],
    ['<iframe src="https://www.youtube.com/embed/dQw4w9WgXcQ?si=a&amp;start=7"></iframe>', 7],
    ['https://youtu.be/dQw4w9WgXcQ?t=0', undefined],
    ['https://youtu.be/dQw4w9WgXcQ?t=', undefined],
    ['https://youtu.be/dQw4w9WgXcQ?t=soon', undefined],
    ['https://youtu.be/dQw4w9WgXcQ?t=86399', 86_399],
    ['https://youtu.be/dQw4w9WgXcQ?t=86400', undefined],
    ['https://youtu.be/dQw4w9WgXcQ?list=42', undefined],
  ])('begins where %s does', (address, start) => {
    expect(recordingAt(address)?.start).toBe(start);
  });

  it.each([
    undefined,
    '',
    'https://example.com/watch?v=dQw4w9WgXcQ',
    'https://www.youtube.com/@somebody',
    'https://www.youtube.com/watch?v=short',
    'https://www.youtube.com/watch?v=muchtoolong1',
    'https://www.youtube.com.evil.example/watch?v=dQw4w9WgXcQ',
    'https://evil.example/https://youtu.be/dQw4w9WgXcQ',
    'https://open.spotify.com/user/4uLU6hMCjMI75M1A2tKUQC',
    'https://open.spotify.com/track/4uLU6hMCjMI75M1A2tKUQC1',
    'Listen to https://youtu.be/dQw4w9WgXcQ',
    'https://youtu.be/dQw4w9WgXcQ is great',
    'https://youtu.be/dQw4w9WgXcQ?t=1\nhttps://youtu.be/dQw4w9WgXcQ?t=2',
    'https://open.spotify.com/track/4uLU6hMCjMI75M1A2tKUQC?si=x is great',
    'javascript:alert("https://youtu.be/dQw4w9WgXcQ")',
    '<iframe src="https://example.com/embed/dQw4w9WgXcQ"></iframe>',
  ])('does not know %s', (address) => {
    expect(recordingAt(address)).toBeNull();
  });
});

describe('playerFor', () => {
  it('plays videos, and sets no cookies before that', () => {
    expect(playerFor({ source: 'youtube/dQw4w9WgXcQ' })).toEqual({
      service: 'YouTube',
      src: 'https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ?autoplay=1',
      href: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
    });
  });

  it('begins in the middle, if somebody wants that', () => {
    const player = {
      src: 'https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ?autoplay=1&start=42',
      href: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=42s',
    };
    expect(playerFor({ source: 'youtube/dQw4w9WgXcQ', start: 42 })).toMatchObject(player);
    expect(playerFor({ source: 'https://youtu.be/dQw4w9WgXcQ?t=42' })).toMatchObject(player);
  });

  it('plays music', () => {
    const player = {
      service: 'Spotify',
      src: 'https://open.spotify.com/embed/track/4uLU6hMCjMI75M1A2tKUQC',
      href: 'https://open.spotify.com/track/4uLU6hMCjMI75M1A2tKUQC',
    };
    const source = 'spotify/track/4uLU6hMCjMI75M1A2tKUQC';
    expect(playerFor({ source })).toEqual(player);
    expect(playerFor({ source: `https://open.${source.replace('/', '.com/')}?si=x` })).toEqual(
      player,
    );
  });

  it.each([
    '',
    'https://example.com/song',
    'javascript:alert(1)',
    'youtube/../../../evi',
    'youtube/dQw4w9WgXcQ?a',
    '/youtube/dQw4w9WgXcQ',
    'spotify/user/4uLU6hMCjMI75M1A2tKUQC',
  ])('has none for “%s”', (source) => {
    expect(playerFor({ source })).toBeNull();
  });

  it('never leads anywhere else', async () => {
    const start = fc.constantFrom(
      'https://youtu.be/',
      'https://www.youtube.com/watch?v=',
      'https://open.spotify.com/track/',
      '<iframe src="https://www.youtube.com/embed/',
      'youtube/',
      'spotify/',
    );
    await fc.assert(
      fc.property(start, fc.string({ unit: 'grapheme', maxLength: 40 }), (address, more) => {
        const player = playerFor({ source: address + more });
        if (player) {
          const { origin, pathname } = new URL(player.src);
          expect(['https://www.youtube-nocookie.com', 'https://open.spotify.com']).toContain(
            origin,
          );
          expect(pathname).toMatch(/^\/embed\/[\w/-]+$/);
        }
      }),
    );
  });
});
