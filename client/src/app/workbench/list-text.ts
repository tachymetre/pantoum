import type { ListItem } from '../api/types';
import { isWebAddress } from '../document/elements';
import { MAX_ITEM } from './limits';

/**
 * Reads a list as people type it: one item in each line, and if a line ends with a web address, it is a link.
 */
export function itemsOf(text: string): ListItem[] {
  return text.split('\n').flatMap((line): ListItem[] => {
    const words = line.trim().split(/\s+/);
    const last = words.at(-1) ?? '';
    if (last === '') return [];
    if (!isWebAddress(last)) return [{ text: words.join(' ') }];
    return [{ text: words.slice(0, -1).join(' ') || nameFor(last), href: last }];
  });
}

/** The other way around, for lists that are already there. */
export function textOf(items: readonly ListItem[]): string {
  return items
    .map(({ text, href }) => {
      if (!href) return text;
      return text === nameFor(href) ? href : `${text} ${href}`;
    })
    .join('\n');
}

/** What a link is called if nobody has given it a name, such as "example.com/films". */
function nameFor(href: string): string {
  const name = href.replace(/^(?:https?:\/\/(?:www\.)?|mailto:)/i, '').replace(/\/$/, '');
  return Array.from(name || href)
    .slice(0, MAX_ITEM)
    .join('');
}
