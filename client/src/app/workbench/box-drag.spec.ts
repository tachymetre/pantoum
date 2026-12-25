import { type Area, BoxDrag, lineAt, placeAt } from './box-drag';

const rows = [
  { top: 0, bottom: 100 },
  { top: 120, bottom: 160 },
];

describe('where a box goes', () => {
  describe('with one column next to the other', () => {
    const areas: [Area, Area] = [
      { column: 'side', left: 0, right: 300, top: 0, bottom: 160, boxes: rows },
      { column: 'main', left: 320, right: 900, top: 0, bottom: 60, boxes: [] },
    ];

    it.each([
      [10, 10, 'side', 0],
      [309, 60, 'side', 1],
      [-50, 139, 'side', 1],
      [10, 5000, 'side', 2],
      [311, 60, 'main', 0],
      [5000, 5000, 'main', 0],
    ] as const)('at %i, %i, that is %s, gap %i', (x, y, column, gap) => {
      expect(placeAt(x, y, areas)).toEqual({ column, gap });
    });

    it('shows a line there, even if the column is empty', () => {
      expect(lineAt({ column: 'side', gap: 1 }, areas)).toEqual({ left: 0, top: 110, width: 300 });
      expect(lineAt({ column: 'main', gap: 0 }, areas)).toEqual({ left: 320, top: 30, width: 580 });
    });
  });

  describe('with one column below the other', () => {
    const areas: [Area, Area] = [
      { column: 'side', left: 0, right: 300, top: 0, bottom: 160, boxes: rows },
      {
        column: 'main',
        left: 0,
        right: 300,
        top: 180,
        bottom: 260,
        boxes: [{ top: 180, bottom: 260 }],
      },
    ];

    it.each([
      [10, 10, 'side', 0],
      [250, 169, 'side', 2],
      [10, 171, 'main', 0],
      [10, 221, 'main', 1],
      [250, 5000, 'main', 1],
    ] as const)('at %i, %i, that is %s, gap %i', (x, y, column, gap) => {
      expect(placeAt(x, y, areas)).toEqual({ column, gap });
    });
  });
});

describe('a box on its way', () => {
  it('is a copy that follows the pointer', () => {
    const frames: FrameRequestCallback[] = [];
    vi.stubGlobal('requestAnimationFrame', (frame: FrameRequestCallback) => frames.push(frame));
    vi.stubGlobal('scrollBy', vi.fn());
    document.body.innerHTML = `
      <div id="desk">
        <div data-column="side"><div data-box="1"><b id="name">One</b></div></div>
        <div data-column="main"><div data-box="2">Two</div></div>
      </div>`;
    const place = (selector: string, x: number, y: number, width: number, height: number) => {
      const element = document.querySelector<HTMLElement>(selector);
      if (!element) throw new Error(selector);
      element.getBoundingClientRect = () => new DOMRect(x, y, width, height);
      return element;
    };
    const desk = place('#desk', 100, 200, 900, 400);
    place('[data-column=side]', 100, 200, 300, 400);
    place('[data-column=main]', 420, 200, 580, 400);
    place('[data-box="2"]', 420, 200, 580, 100);
    const box = place('[data-box="1"]', 100, 200, 300, 80);

    const lines: unknown[] = [];
    const start = new PointerEvent('pointerdown', { clientX: 130, clientY: 210 });
    const drag = new BoxDrag(desk, box, start, (line) => lines.push(line));
    const ghost = desk.querySelector<HTMLElement>('.ghost');
    expect(ghost?.textContent).toBe('One');
    expect(ghost?.style.width).toBe('300px');
    expect(ghost?.style.transform).toContain('translate(100px, 200px)');
    // It must not be taken for the box.
    expect(desk.querySelectorAll('[data-box="1"], #name')).toHaveLength(2);
    expect(drag.place).toEqual({ column: 'side', gap: 0 });

    drag.move(630, 310);
    frames.at(-1)?.(0);
    expect(ghost?.style.transform).toContain('translate(600px, 300px)');
    expect(drag.corner).toEqual({ left: 600, top: 300 });
    expect(drag.place).toEqual({ column: 'main', gap: 1 });
    expect(lines.at(-1)).toEqual({ left: 320, top: 106, width: 580 });

    drag.end();
    expect(desk.querySelector('.ghost')).toBeNull();
  });
});
