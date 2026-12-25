import type { Mark } from './document';

/** The HTML that shows a mark. The editor and the reader share it, so that both show the same. */
export interface MarkElement {
  readonly tag: 'a' | 'em' | 'mark' | 's' | 'span' | 'strong' | 'u';
  readonly class?: string;
  readonly href?: string;
}

export function elementFor(mark: Mark): MarkElement {
  switch (mark.type) {
    case 'bold':
      return { tag: 'strong' };
    case 'italic':
      return { tag: 'em' };
    case 'underline':
      return { tag: 'u' };
    case 'strike':
      return { tag: 's' };
    case 'link':
      return { tag: 'a', href: mark.attrs.href };
    case 'color':
      return { tag: 'span', class: `ink ${mark.attrs.color}` };
    case 'highlight':
      return { tag: 'mark', class: `${mark.attrs.look} ${mark.attrs.color}` };
    case 'size':
      return { tag: 'span', class: mark.attrs.size };
    case 'effect':
      return { tag: 'span', class: mark.attrs.effect };
  }
}

/** The server checks addresses as well, but this is the last chance to keep a script from being one. */
export function isWebAddress(address: string): boolean {
  return /^(https?:\/\/|mailto:)[^\s<>"]+$/i.test(address);
}
