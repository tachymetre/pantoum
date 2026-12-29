import type { PlayerAttrs } from '../document/document';
import { changeLook, newPlayer } from './new-player';

describe('newPlayer', () => {
  it.each([
    ['https://youtu.be/dQw4w9WgXcQ?t=42', 'television', null],
    ['youtube.com/watch?v=dQw4w9WgXcQ', 'television', null],
    [' www.youtube.com/watch?v=dQw4w9WgXcQ ', 'television', null],
    ['https://music.youtube.com/watch?v=dQw4w9WgXcQ', 'turntable', 70],
    ['open.spotify.com/track/4uLU6hMCjMI75M1A2tKUQC', 'turntable', 70],
  ])('plays %s on a fitting device', (address, look, width) => {
    expect(newPlayer(address)).toMatchObject({ look, width });
  });

  it('takes over what there is to play, and where to begin', () => {
    expect(newPlayer('https://youtu.be/dQw4w9WgXcQ?t=42')).toEqual({
      source: 'youtube/dQw4w9WgXcQ',
      start: 42,
      look: 'television',
      width: null,
    });
  });

  it.each([
    '',
    'example.com',
    'https://example.com',
    'youtu.be',
    'youtu.be/dQw4w9WgXcQ?t=1 is great',
  ])('cannot play “%s”', (address) => {
    expect(newPlayer(address)).toBeNull();
  });
});

describe('changeLook', () => {
  const clip: PlayerAttrs = { source: 'youtube/dQw4w9WgXcQ', look: 'television' };

  it('changes the size along with the device', () => {
    expect(changeLook(clip, 'cassette')).toEqual({ look: 'cassette', width: 55 });
    expect(changeLook({ ...clip, look: 'cassette', width: 55 }, 'television')).toEqual({
      look: 'television',
      width: null,
    });
  });

  it('but not if somebody has chosen one', () => {
    expect(changeLook({ ...clip, width: 45 }, 'cassette')).toEqual({ look: 'cassette' });
  });
});
