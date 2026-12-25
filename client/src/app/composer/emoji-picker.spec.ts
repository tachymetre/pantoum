import { TestBed } from '@angular/core/testing';
import { fill, find } from '../../testing/app';
import { EmojiPicker } from './emoji-picker';

describe('EmojiPicker', () => {
  async function open() {
    const fixture = TestBed.createComponent(EmojiPicker);
    const picker = fixture.nativeElement as HTMLElement;
    const picked: string[] = [];
    fixture.componentInstance.pick.subscribe((emoji) => picked.push(emoji));
    await vi.waitFor(() => find(picker, 'button[aria-label="grinning face"]'));
    const shown = () =>
      [...picker.querySelectorAll('.grid button')].map(({ textContent }) => textContent.trim());
    return { picker, picked, shown, settle: () => fixture.whenStable() };
  }

  beforeEach(() => {
    localStorage.clear();
  });

  it('has a page for every group', async () => {
    const { picker, shown, settle } = await open();
    expect(shown()[0]).toBe('😀');
    find(picker, '[aria-label=Food]').click();
    await settle();
    expect(shown()).toContain('🍜');
    expect(shown()).not.toContain('😀');
  });

  it('finds emoji by what they are about', async () => {
    const { picker, picked, shown, settle } = await open();
    fill(picker, 'input', 'Red heart');
    await settle();
    expect(shown()[0]).toBe('❤️');
    fill(picker, 'input', 'unicorn');
    await settle();
    expect(shown()).toEqual(['🦄']);
    find(picker, 'input').dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }));
    expect(picked).toEqual(['🦄']);
    fill(picker, 'input', 'xyzzy');
    await settle();
    expect(find(picker, '.grid').textContent).toContain('There is no such emoji.');
  });

  it('remembers what was used lately', async () => {
    const first = await open();
    find(first.picker, '[aria-label="face with tears of joy"]').click();
    find(first.picker, '[aria-label="grinning face"]').click();
    expect(first.picked).toEqual(['😂', '😀']);

    const second = await open();
    expect(second.shown()).toEqual(['😀', '😂']);
  });

  it('can be used with the arrow keys', async () => {
    const { picker } = await open();
    document.body.append(picker);
    const press = (key: string) =>
      document.activeElement?.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }));
    const buttons = [...picker.querySelectorAll<HTMLElement>('.grid button')];
    expect(buttons.filter(({ tabIndex }) => tabIndex === 0)).toHaveLength(1);
    buttons[0]?.focus();
    press('ArrowRight');
    press('ArrowDown');
    expect(document.activeElement).toBe(buttons[9]);
    press('ArrowUp');
    press('ArrowLeft');
    press('ArrowLeft');
    expect(document.activeElement).toBe(buttons[0]);
    picker.remove();
  });
});
