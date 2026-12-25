/** What people typed before there were emoji. */
export const SMILEYS: Readonly<Record<string, string>> = {
  ':)': '🙂',
  ':-)': '🙂',
  '=)': '🙂',
  ':(': '🙁',
  ':-(': '🙁',
  ':D': '😄',
  ':-D': '😄',
  '=D': '😄',
  ';)': '😉',
  ';-)': '😉',
  ':P': '😛',
  ':-P': '😛',
  ':p': '😛',
  ':o': '😮',
  ':O': '😮',
  ':-O': '😮',
  ":'(": '😢',
  ':((': '😭',
  ':))': '😆',
  ':*': '😘',
  ':-*': '😘',
  ':x': '😍',
  '8-)': '😎',
  'B-)': '😎',
  '>:)': '😈',
  ':|': '😐',
  ':-|': '😐',
  ':/': '😕',
  ':-/': '😕',
  '<3': '❤️',
  '</3': '💔',
  '=((': '💔',
  ':">': '☺️',
  '(y)': '👍',
  '(n)': '👎',
  '@};-': '🌹',
  '\\o/': '🙌',
};

/** A pattern for all of them. */
export const smileyPattern = Object.keys(SMILEYS)
  .map((smiley) => smiley.replace(/[\\^$.*+?()[\]{}|/]/g, '\\$&'))
  // The long ones first, or ":))" would never be found.
  .sort((a, b) => b.length - a.length)
  .join('|');

/** Turns every smiley between spaces into an emoji. In "http://" or "(a:b)", nothing happens. */
export function withEmoji(text: string): string {
  return text.replace(
    new RegExp(`(?<!\\S)(?:${smileyPattern})(?!\\S)`, 'g'),
    (smiley) => SMILEYS[smiley] ?? smiley,
  );
}
