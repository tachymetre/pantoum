import {
  InputRule,
  inputRules,
  textblockTypeInputRule,
  wrappingInputRule,
} from 'prosemirror-inputrules';
import { type EditorState, Plugin, type Transaction } from 'prosemirror-state';
import { smileyPattern, SMILEYS } from '../document/smileys';
import { insertInto } from './blocks';
import { schema } from './schema';

/** Replaces the smiley before the cursor, and adds what has been typed after it. */
function replaceSmiley(state: EditorState, smiley: string, after = ''): Transaction | null {
  const emoji = SMILEYS[smiley];
  if (!emoji) return null;
  const { $from } = state.selection;
  const start = $from.pos - smiley.length;
  return state.tr.replaceWith(start, $from.pos, schema.text(emoji + after, $from.marks()));
}

/** A smiley between spaces turns into an emoji. In "http://" or "(a:b)", nothing happens. */
const smileys = new InputRule(
  new RegExp(`(?:^|\\s)(${smileyPattern})\\s$`),
  (state, [, smiley = '']) => replaceSmiley(state, smiley, ' '),
);

const LAST_SMILEY = new RegExp(`(?:^|\\s)(${smileyPattern})$`);

/** Nobody types a space at the end of a line, so the enter key does the same. */
export const smileysAtTheEnd = new Plugin({
  props: {
    handleKeyDown(view, { key }) {
      const { $from, empty } = view.state.selection;
      if (key === 'Enter' && empty && $from.parent.isTextblock && !view.composing) {
        const text = $from.parent.textBetween(0, $from.parentOffset, null, '\ufffc');
        const [, smiley = ''] = LAST_SMILEY.exec(text) ?? [];
        const change = replaceSmiley(view.state, smiley);
        if (change) view.dispatch(change);
      }
      // The line still has to end.
      return false;
    },
  },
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
