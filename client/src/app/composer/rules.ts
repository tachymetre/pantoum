import {
  InputRule,
  inputRules,
  textblockTypeInputRule,
  wrappingInputRule,
} from 'prosemirror-inputrules';
import { insertInto } from './blocks';
import { schema } from './schema';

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

const escaped = Object.keys(SMILEYS)
  .map((smiley) => smiley.replace(/[\\^$.*+?()[\]{}|/]/g, '\\$&'))
  // The long ones first, or ":))" would never be found.
  .sort((a, b) => b.length - a.length);

/** A smiley between spaces turns into an emoji. In "http://" or "(a:b)", nothing happens. */
const smileys = new InputRule(new RegExp(`(?:^|\\s)(${escaped.join('|')})\\s$`), (state, match) => {
  const smiley = match[1] ?? '';
  const emoji = SMILEYS[smiley];
  if (!emoji) return null;
  const { $from } = state.selection;
  const start = $from.pos - smiley.length;
  return state.tr.replaceWith(start, $from.pos, schema.text(`${emoji} `, $from.marks()));
});

/** Shortcuts at the beginning of a line, as in Markdown. */
const markdown = [
  textblockTypeInputRule(/^(#{1,3})\s$/, schema.nodes.heading, ([, signs]) => ({
    level: signs?.length === 3 ? 3 : 2,
  })),
  textblockTypeInputRule(/^>\s$/, schema.nodes.quote),
  wrappingInputRule(/^[-*•]\s$/, schema.nodes.bulletList),
  wrappingInputRule(/^1[.)]\s$/, schema.nodes.orderedList),
  new InputRule(/^(---|\*\*\*)$/, (state, _, start, end) =>
    state.selection.$from.depth === 1
      ? insertInto(state.tr.delete(start, end), schema.node('divider'))
      : null,
  ),
];

export const shortcuts = inputRules({ rules: [...markdown, smileys] });
