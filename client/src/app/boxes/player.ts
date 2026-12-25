/** Something that plays music or a video right on the page. */
export interface Player {
  readonly service: 'YouTube' | 'Spotify';
  readonly src: string;
}

const YOUTUBE =
  /^https:\/\/(?:(?:www\.|m\.|music\.)?youtube\.com\/(?:watch\?(?:[^#]*&)?v=|shorts\/|embed\/)|youtu\.be\/)([\w-]{11})(?:[?&#/]|$)/;

const SPOTIFY =
  /^https:\/\/open\.spotify\.com\/(?:intl-[a-z]+\/)?(track|album|playlist)\/([A-Za-z0-9]{22})(?:[?#/]|$)/;

/**
 * Finds the player for an address that people copy from their browser. Its own address is put together from nothing but
 * the id of the song, so it cannot lead anywhere else. The security policy of `server/security.ts` has the same services.
 */
export function playerFor(href: string | undefined): Player | null {
  const [, video] = YOUTUBE.exec(href ?? '') ?? [];
  if (video) {
    const src = `https://www.youtube-nocookie.com/embed/${video}?autoplay=1`;
    return { service: 'YouTube', src };
  }
  const [, kind, id] = SPOTIFY.exec(href ?? '') ?? [];
  if (kind && id) {
    return { service: 'Spotify', src: `https://open.spotify.com/embed/${kind}/${id}` };
  }
  return null;
}
