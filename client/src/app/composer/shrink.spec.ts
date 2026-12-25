import { PictureError, shrink } from './shrink';

describe('shrink', () => {
  /** jsdom cannot paint, so this only looks at what the browser is asked to do. */
  function pretend(width: number, height: number, knowsWebp = true) {
    const context = { drawImage: vi.fn(), fillRect: vi.fn() };
    const size = { width: 0, height: 0 };
    vi.stubGlobal('createImageBitmap', () => Promise.resolve({ width, height }));
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(context as never);
    vi.spyOn(HTMLCanvasElement.prototype, 'toBlob').mockImplementation(function (
      this: HTMLCanvasElement,
      callback,
      type,
    ) {
      size.width = this.width;
      size.height = this.height;
      const isPng = type === 'image/webp' && !knowsWebp;
      callback(new Blob(['small'], { type: isPng ? 'image/png' : type }));
    });
    return { context, size };
  }
  const file = (type: string, kilobytes = 1000) =>
    new File(['x'.repeat(kilobytes * 1024)], 'x', { type });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('makes large photos smaller', async () => {
    const { size } = pretend(4000, 3000);
    const result = await shrink(file('image/jpeg'));
    expect(result.type).toBe('image/webp');
    expect(size).toEqual({ width: 1600, height: 1200 });
  });

  it('does not let long screenshots become endless', async () => {
    const { size } = pretend(1000, 8000);
    await shrink(file('image/png'));
    expect(size).toEqual({ width: 500, height: 4000 });
  });

  it('leaves small pictures alone', async () => {
    pretend(800, 600);
    const small = file('image/png', 100);
    expect(await shrink(small)).toBe(small);
    expect(await shrink(file('image/png', 1000))).not.toBe(small);
  });

  it('puts transparent pictures on white where there is no WebP', async () => {
    const { context } = pretend(800, 600, false);
    expect((await shrink(file('image/png'))).type).toBe('image/jpeg');
    expect(context.fillRect).toHaveBeenCalledWith(0, 0, 800, 600);
  });

  it('keeps GIFs moving, unless they are too large', async () => {
    const gif = file('image/gif', 2048);
    expect(await shrink(gif)).toBe(gif);
    await expect(shrink(file('image/gif', 2049))).rejects.toThrow('It can have 2 MB at most.');
  });

  it('refuses what is not a picture', async () => {
    await expect(shrink(file('application/pdf'))).rejects.toBeInstanceOf(PictureError);
    vi.stubGlobal('createImageBitmap', () => Promise.reject(new DOMException('Broken')));
    await expect(shrink(file('image/jpeg'))).rejects.toThrow('This picture seems to be broken.');
  });
});
