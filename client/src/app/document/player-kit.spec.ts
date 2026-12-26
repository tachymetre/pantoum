import { TestBed } from '@angular/core/testing';
import type { PlayerAttrs } from './document';
import { PlayerKit } from './player-kit';

describe('a player', () => {
  const clip: PlayerAttrs = {
    source: 'youtube/dQw4w9WgXcQ',
    look: 'television',
    title: 'Never Gonna <b>Give</b> You Up',
    artist: 'Rick Astley',
  };
  const song: PlayerAttrs = {
    source: 'spotify/track/4uLU6hMCjMI75M1A2tKUQC',
    look: 'cassette',
  };

  afterEach(() => {
    document.body.replaceChildren();
  });

  function make(...all: PlayerAttrs[]) {
    const kit = TestBed.createComponent(PlayerKit).componentInstance;
    const figures = all.map((attrs) => {
      const figure = kit.make(document, attrs);
      document.body.append(figure);
      return {
        figure,
        toggle: () => {
          kit.toggle(figure);
        },
        button: () => figure.querySelector('button'),
        screen: () => figure.querySelector('iframe'),
      };
    });
    return figures as [(typeof figures)[0], ...typeof figures];
  }

  it('says what it plays, and leads there without scripts, too', () => {
    const [{ figure, button, screen }] = make({
      ...clip,
      start: 42,
      width: 80,
      tilt: 2,
      align: 'left',
    });
    expect(figure.className).toBe('player television left');
    expect(figure.getAttribute('style')).toBe('--width: 80%; --tilt: 2deg');
    const link = figure.querySelector('a');
    expect(link?.textContent).toBe(clip.title);
    expect(link?.getAttribute('href')).toBe('https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=42s');
    expect(link?.rel).toBe('nofollow ugc');
    expect(figure.querySelector('.artist')?.textContent).toBe('Rick Astley');
    expect(button()?.textContent).toBe('Play from YouTube');
    expect(button()?.getAttribute('aria-label')).toBe(`Play from YouTube: ${clip.title ?? ''}`);
    // Nobody gets to know who is reading this.
    expect(screen()).toBeNull();
  });

  it('has a name, even if nobody has given it one', () => {
    const [music, video] = make(song, { ...clip, title: null, artist: null });
    expect(music.figure.textContent).toBe('MusicPlay from Spotify');
    expect(video?.figure.textContent).toBe('A videoPlay from YouTube');
  });

  it('plays on the screen of a television', () => {
    const [{ figure, toggle, button, screen }] = make({ ...clip, start: 42 });
    toggle();
    expect(screen()?.src).toBe(
      'https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ?autoplay=1&start=42',
    );
    expect(screen()?.title).toBe(clip.title);
    expect(screen()?.allow).toContain('autoplay');
    expect(screen()?.referrerPolicy).toBe('strict-origin-when-cross-origin');
    expect(screen()?.parentElement?.className).toBe('frame');
    expect(figure.classList).toContain('is-on');
    expect(button()?.getAttribute('aria-label')).toBe(`Stop: ${clip.title ?? ''}`);

    toggle();
    expect(screen()).toBeNull();
    expect(figure.classList).not.toContain('is-on');
    expect(button()?.textContent).toBe('Play from YouTube');
  });

  it('plays below a cassette', () => {
    const [{ figure, toggle, screen }] = make(song);
    toggle();
    expect(screen()?.parentElement).toBe(figure);
    expect(screen()?.className).toBe('Spotify');
    expect(screen()?.src).toBe('https://open.spotify.com/embed/track/4uLU6hMCjMI75M1A2tKUQC');
  });

  it('is quiet when another one begins', () => {
    const [first, second] = make(clip, song);
    first.toggle();
    second?.toggle();
    expect(first.screen()).toBeNull();
    expect(first.button()?.textContent).toBe('Play from YouTube');
    expect(second?.screen()).not.toBeNull();
  });

  it('knows songs from an address', () => {
    const [{ figure, toggle, screen }] = make({
      ...clip,
      source: 'https://youtu.be/dQw4w9WgXcQ?t=7',
    });
    expect(figure.querySelector('a')?.href).toBe(
      'https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=7s',
    );
    toggle();
    expect(screen()?.src).toMatch(/dQw4w9WgXcQ\?autoplay=1&start=7$/);
  });

  it('is only for looking at when it does not know where the song is', () => {
    const [{ figure, toggle, screen }] = make({ ...clip, source: 'javascript:alert(1)' });
    expect(figure.textContent).toBe(`${clip.title ?? ''}Rick Astley`);
    expect(figure.querySelector('a, button')).toBeNull();
    toggle();
    expect(screen()).toBeNull();
    expect(figure.classList).not.toContain('is-on');
  });

  it('leads to songs from elsewhere', () => {
    const [{ figure }] = make({ ...clip, source: 'https://example.com/song' });
    const link = figure.querySelector('a');
    expect(link?.textContent).toBe('Listen');
    expect(link?.href).toBe('https://example.com/song');
    expect(link?.rel).toBe('noopener nofollow ugc');
    expect(figure.querySelector('button')).toBeNull();
  });
});
