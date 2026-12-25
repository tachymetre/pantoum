import * as fc from 'fast-check';
import { playerFor } from './player';

describe('playerFor', () => {
  it.each([
    'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
    'https://youtube.com/watch?v=dQw4w9WgXcQ&t=42s',
    'https://m.youtube.com/watch?list=PL123&v=dQw4w9WgXcQ',
    'https://music.youtube.com/watch?v=dQw4w9WgXcQ&si=abc',
    'https://youtu.be/dQw4w9WgXcQ?si=abc',
    'https://www.youtube.com/shorts/dQw4w9WgXcQ',
    'https://www.youtube.com/embed/dQw4w9WgXcQ',
  ])('knows %s', (address) => {
    expect(playerFor(address)).toEqual({
      service: 'YouTube',
      src: 'https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ?autoplay=1',
    });
  });

  it.each([
    ['https://open.spotify.com/track/4uLU6hMCjMI75M1A2tKUQC', 'track/4uLU6hMCjMI75M1A2tKUQC'],
    [
      'https://open.spotify.com/intl-de/album/4uLU6hMCjMI75M1A2tKUQC?si=x',
      'album/4uLU6hMCjMI75M1A2tKUQC',
    ],
  ])('knows %s', (address, path) => {
    const src = `https://open.spotify.com/embed/${path}`;
    expect(playerFor(address)).toEqual({ service: 'Spotify', src });
  });

  it.each([
    undefined,
    '',
    'https://example.com/watch?v=dQw4w9WgXcQ',
    'https://www.youtube.com/@somebody',
    'https://www.youtube.com/watch?v=short',
    'https://www.youtube.com.evil.example/watch?v=dQw4w9WgXcQ',
    'https://evil.example/https://youtu.be/dQw4w9WgXcQ',
    'http://youtu.be/dQw4w9WgXcQ',
    'javascript:alert("https://youtu.be/dQw4w9WgXcQ")',
  ])('leaves %s to the browser', (address) => {
    expect(playerFor(address)).toBeNull();
  });

  it('never leads anywhere else', async () => {
    const start = fc.constantFrom(
      'https://youtu.be/',
      'https://www.youtube.com/watch?v=',
      'https://open.spotify.com/track/',
    );
    await fc.assert(
      fc.property(start, fc.string({ unit: 'grapheme', maxLength: 40 }), (address, more) => {
        const player = playerFor(address + more);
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
