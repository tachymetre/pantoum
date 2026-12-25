/** Nobody ever sees more than this, in pixels. */
const MAX_WIDTH = 1600;
const MAX_HEIGHT = 4000;

/** What the server accepts, in bytes. */
const MAX_SIZE = 2 * 1024 * 1024;

/** Below this, it is not worth the trouble. */
const SMALL = 300 * 1024;

/** The browser turns other formats, such as those of iPhones, into one of these. */
export const PICTURE_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];

export class PictureError extends Error {}

/**
 * Makes a picture small enough for the web before it is sent. Photos lose about nine tenths of their weight that way, and
 * also the place where they were taken.
 */
export async function shrink(file: Blob): Promise<Blob> {
  if (!PICTURE_TYPES.includes(file.type)) {
    throw new PictureError('Pantoum only knows pictures as JPEG, PNG, WebP or GIF.');
  }
  if (file.type === 'image/gif') {
    // They would stop moving.
    if (file.size <= MAX_SIZE) return file;
    throw new PictureError('This GIF is too large. It can have 2 MB at most.');
  }

  const bitmap = await createImageBitmap(file).catch(() => {
    throw new PictureError('This picture seems to be broken.');
  });
  const scale = Math.min(1, MAX_WIDTH / bitmap.width, MAX_HEIGHT / bitmap.height);
  if (scale === 1 && file.size <= SMALL) return file;

  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(bitmap.width * scale));
  canvas.height = Math.max(1, Math.round(bitmap.height * scale));
  const context = canvas.getContext('2d');
  if (!context) throw new PictureError('Your browser cannot work with pictures.');
  context.imageSmoothingQuality = 'high';
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);

  const webp = await toBlob(canvas, 'image/webp');
  // Safari cannot write WebP, and silently makes a PNG instead.
  if (webp.type === 'image/webp') return webp;
  context.globalCompositeOperation = 'destination-over';
  context.fillStyle = '#fff';
  context.fillRect(0, 0, canvas.width, canvas.height);
  return toBlob(canvas, 'image/jpeg');
}

function toBlob(canvas: HTMLCanvasElement, type: string): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) resolve(blob);
        else reject(new PictureError('This picture is too large for your browser.'));
      },
      type,
      0.85,
    );
  });
}
