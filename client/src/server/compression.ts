import type { IncomingMessage } from 'node:http';
import { promisify } from 'node:util';
import {
  brotliCompress,
  constants,
  createBrotliCompress,
  createGzip,
  gzip,
  type BrotliOptions,
} from 'node:zlib';

export type Encoding = 'br' | 'gzip';

/** Answers that are made for one request have to be ready soon. Level 4 is the best that costs next to nothing. */
const FAST: BrotliOptions = { params: { [constants.BROTLI_PARAM_QUALITY]: 4 } };

const compressors = {
  br: (text: string) => promisify(brotliCompress)(text, FAST),
  gzip: (text: string) => promisify(gzip)(text),
};

export function acceptedEncoding(request: IncomingMessage): Encoding | undefined {
  const accepted = request.headers['accept-encoding'] ?? '';
  return (['br', 'gzip'] as const).find((encoding) => accepted.includes(encoding));
}

export function compress(text: string, encoding: Encoding): Promise<Buffer> {
  return compressors[encoding](text);
}

export function createCompressor(encoding: Encoding) {
  return encoding === 'br' ? createBrotliCompress(FAST) : createGzip();
}
