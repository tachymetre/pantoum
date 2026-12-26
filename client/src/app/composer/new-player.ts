import type { PlayerAttrs, PlayerLook } from '../document/document';
import { recordingAt } from '../document/player';

/** How wide they are at first, in percent of the text. Nobody has a cassette as large as a television. */
const USUAL_WIDTH: Readonly<Record<PlayerLook, number | null>> = {
  television: null,
  turntable: 70,
  cassette: 55,
};

/** Finds something to play what is at an address. The code that YouTube and Spotify have for other pages works, too. */
export function newPlayer(address: string): PlayerAttrs | null {
  // Nobody types "https://".
  const recording = recordingAt(address) ?? recordingAt(`https://${address.trim()}`);
  if (!recording) return null;
  const isMusic = /^spotify|\/\/music\./.test(`${recording.source} ${address}`);
  const look = isMusic ? 'turntable' : 'television';
  return { ...recording, look, width: USUAL_WIDTH[look] };
}

/** Plays it on something else. That has its own usual width, unless the author has chosen another one. */
export function changeLook(
  { look: old, width = null }: PlayerAttrs,
  look: PlayerLook,
): Partial<PlayerAttrs> {
  return width === USUAL_WIDTH[old] ? { look, width: USUAL_WIDTH[look] } : { look };
}
