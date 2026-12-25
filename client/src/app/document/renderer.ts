import type { Picture } from '../api/types';
import type { Block, Inline, ListItem, PictureBlock, StoryDocument } from './document';
import { elementFor, isWebAddress } from './elements';
import { dressFigure, makeFigure } from './figure';

/**
 * Builds the elements of a story, on the server as well as in the browser.
 *
 * Templates could do that, too. But a story has many kinds of blocks and formats, and Angular leaves a comment node for
 * each of them behind every word. This way, there is nothing but the text, and nothing to do for the browser when the
 * story came with the page.
 *
 * The server's DOM only knows the classic methods, such as `appendChild`.
 */
export class Renderer {
  private pictures: readonly Picture[] = [];

  constructor(private readonly dom: Document) {}

  render(story: StoryDocument, pictures: readonly Picture[] = []): Node {
    this.pictures = pictures;
    const fragment = this.dom.createDocumentFragment();
    for (const [i, block] of story.content.entries()) {
      // Readers see the first blocks at once, so their pictures have to hurry.
      const node = block.type === 'picture' ? this.picture(block, i < 2) : this.block(block);
      fragment.appendChild(node);
    }
    return fragment;
  }

  private picture({ attrs }: PictureBlock, isUrgent = false): Node {
    const picture = this.pictures.find(({ id }) => id === attrs.id);
    if (!picture) return this.dom.createTextNode('');
    const figure = makeFigure(this.dom, picture, isUrgent);
    dressFigure(figure, attrs);
    return figure;
  }

  private block(block: Block | ListItem): Node {
    switch (block.type) {
      case 'paragraph':
        return this.element('p', block.attrs?.align, this.line(block.content));
      case 'heading':
        return this.element(`h${block.attrs.level}`, block.attrs.align, this.line(block.content));
      case 'quote':
        return this.element('blockquote', block.attrs?.align, this.line(block.content));
      case 'bulletList':
        return this.element('ul', undefined, this.blocks(block.content));
      case 'orderedList':
        return this.element('ol', undefined, this.blocks(block.content));
      case 'listItem':
        return this.element('li', undefined, this.blocks(block.content));
      case 'divider':
        return this.element('hr', block.attrs?.look);
      case 'picture':
        return this.picture(block);
    }
  }

  private blocks(blocks: readonly (Block | ListItem)[] = []): Node[] {
    return blocks.map((block) => this.block(block));
  }

  /** Neighbours with the same marks share their elements: a link stays one link, even if only half of it is bold. */
  private line(content: readonly Inline[] = []): Node[] {
    const line = this.dom.createDocumentFragment();
    let open: { readonly key: string; readonly element: Element }[] = [];

    for (const node of content) {
      const marks = node.type === 'text' ? (node.marks ?? []) : [];
      const keys = marks.map((mark) => JSON.stringify(mark));
      const different = keys.findIndex((key, i) => open[i]?.key !== key);
      open = open.slice(0, different === -1 ? keys.length : different);

      for (const [i, mark] of marks.entries()) {
        if (i < open.length) continue;
        const { tag, class: className, href } = elementFor(mark);
        const element = this.element(tag, className);
        if (href && isWebAddress(href)) {
          element.setAttribute('href', href);
          element.setAttribute('rel', 'nofollow ugc');
        }
        (open.at(-1)?.element ?? line).appendChild(element);
        open.push({ key: keys[i] ?? '', element });
      }

      (open.at(-1)?.element ?? line).appendChild(
        node.type === 'text' ? this.dom.createTextNode(node.text) : this.element('br'),
      );
    }
    return [line];
  }

  private element(tag: string, className?: string, children: readonly Node[] = []): Element {
    const element = this.dom.createElement(tag);
    if (className) element.className = className;
    for (const child of children) element.appendChild(child);
    return element;
  }
}
