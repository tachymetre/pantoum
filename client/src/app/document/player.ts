/** Something that plays music or a video right on the page. */
export interface Player {
  readonly service: 'YouTube' | 'Spotify';
  /** The player itself. */
  readonly src: string;
  /** The page of the song or the video, for everybody who would rather go there. */
  readonly href: string;
}

/** What to play, and where to begin. */
export interface Recording {
  /** A service, and what it is called there, such as `youtube/dQw4w9WgXcQ`. Pages have an address here. */
  readonly source: string;
  /** In seconds. */
  readonly start?: number | null;
}

const YOUTUBE =
  /^https?:\/\/(?:(?:www\.|m\.|music\.)?youtube(?:-nocookie)?\.com\/(?:watch\?(?:[^#\s]*&)?v=|shorts\/|live\/|embed\/)|youtu\.be\/)([\w-]{11})(?:[?&#/]\S*)?$/;

const SPOTIFY =
  /^https?:\/\/open\.spotify\.com\/(?:intl-[a-z]+\/|embed\/)?((?:track|album|playlist|artist|show|episode)\/[A-Za-z0-9]{22})(?:[?#/]\S*)?$/;

/** What people get when they ask for the code to put a video into a page of their own. */
const EMBED_CODE = /^<iframe\s[^>]*?\bsrc="([^"]+)"/;

/** YouTube says "42", "42s" and "1h2m3s". In the code to embed it, there is an "&amp;" in front of it. */
const START = /[?&#;](?:t|start)=(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s?)?(?:[&#]|$)/;

const DAY = 24 * 60 * 60;

/** Finds out what there is to play at an address that people copy from their browser. */
export function recordingAt(text = ''): Recording | null {
  const address = EMBED_CODE.exec(text.trim())?.[1] ?? text.trim();
  const [, video] = YOUTUBE.exec(address) ?? [];
  if (video) {
    const [, hours = 0, minutes = 0, seconds = 0] = START.exec(address) ?? [];
    const start = Number(hours) * 3600 + Number(minutes) * 60 + Number(seconds);
    return { source: `youtube/${video}`, ...(start > 0 && start < DAY && { start }) };
  }
  const [, record] = SPOTIFY.exec(address) ?? [];
  return record ? { source: `spotify/${record}` } : null;
}

/** The server allows the same, in `app/Support/Document.php`. */
const SOURCE =
  /^(?:youtube\/([\w-]{11})|spotify\/((?:track|album|playlist|artist|show|episode)\/[A-Za-z0-9]{22}))$/;

/**
 * Finds the player for a recording. The address is put together from nothing but the name of the song, so it cannot lead
 * anywhere else. The security policy of `server/security.ts` has the same services.
 */
function playerOf({ source, start }: Recording): Player | null {
  const [, video, record] = SOURCE.exec(source) ?? [];
  if (video) {
    return {
      service: 'YouTube',
      src: `https://www.youtube-nocookie.com/embed/${video}?autoplay=1${start ? `&start=${start}` : ''}`,
      href: `https://www.youtube.com/watch?v=${video}${start ? `&t=${start}s` : ''}`,
    };
  }
  return record
    ? {
        service: 'Spotify',
        src: `https://open.spotify.com/embed/${record}`,
        href: `https://open.spotify.com/${record}`,
      }
    : null;
}

/** Finds the player for a recording, or for what is at an address. There is none for songs from anywhere else. */
export function playerFor(recording: Recording): Player | null {
  return playerOf(recordingAt(recording.source) ?? recording);
}
