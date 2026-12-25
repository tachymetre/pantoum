import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { extname, join, sep } from 'node:path';
import { acceptedEncoding, type Encoding } from './compression';

export interface Asset {
  readonly type: string;
  readonly etag: string;
  readonly immutable: boolean;
  readonly body: Buffer;
  readonly compressed: Partial<Record<Encoding, Buffer>>;
}

const TYPES: Record<string, string> = {
  '.css': 'text/css; charset=utf-8',
  '.ico': 'image/x-icon',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.txt': 'text/plain; charset=utf-8',
  '.webmanifest': 'application/manifest+json',
  '.webp': 'image/webp',
  '.woff2': 'font/woff2',
};

/** The build puts a hash of the content into the names of its files, as in `main-B7HK2LQA.js` or `chunk-D-ravIVu.js`. */
const HASHED = /-(?:[A-Z0-9]{8}\.\w+|[\w-]{8}\.js)$/;

/**
 * Reads the built files into memory, together with the compressed copies that `tools/compress.mjs` put next to them. So
 * no request has to wait for the disk or for a compressor.
 */
export function loadAssets(folder: string): ReadonlyMap<string, Asset> {
  const assets = new Map<string, Asset>();
  // There is no such folder while developing: the Angular CLI serves the files itself.
  if (!existsSync(folder)) return assets;

  for (const entry of readdirSync(folder, { recursive: true, withFileTypes: true })) {
    const type = TYPES[extname(entry.name)];
    if (!entry.isFile() || !type) continue;

    const file = join(entry.parentPath, entry.name);
    const body = readFileSync(file);
    const read = (path: string) => (existsSync(path) ? readFileSync(path) : undefined);
    assets.set(file.slice(folder.length).replaceAll(sep, '/'), {
      type,
      etag: `"${createHash('sha256').update(body).digest('base64url').slice(0, 16)}"`,
      immutable: HASHED.test(entry.name),
      body,
      compressed: { br: read(`${file}.br`), gzip: read(`${file}.gz`) },
    });
  }
  return assets;
}

export function sendAsset(asset: Asset, request: IncomingMessage, response: ServerResponse) {
  response.setHeader('Content-Type', asset.type);
  response.setHeader('ETag', asset.etag);
  response.setHeader(
    'Cache-Control',
    asset.immutable ? 'public, max-age=31536000, immutable' : 'public, max-age=3600',
  );
  response.setHeader('Vary', 'Accept-Encoding');
  if (request.headers['if-none-match'] === asset.etag) {
    response.writeHead(304).end();
    return;
  }

  const encoding = acceptedEncoding(request);
  const compressed = encoding && asset.compressed[encoding];
  if (compressed) response.setHeader('Content-Encoding', encoding);

  const body = compressed ?? asset.body;
  response.setHeader('Content-Length', body.length);
  response.end(request.method === 'HEAD' ? undefined : body);
}
