import type { IncomingMessage, ServerResponse } from 'node:http';
import { sendAsset, type Asset } from './assets';
import { PageCache } from './page-cache';
import { createPages, type Render } from './pages';
import { createProxy } from './proxy';
import { setSecurityHeaders } from './security';

export interface HandlerOptions {
  readonly api: URL;
  readonly assets: ReadonlyMap<string, Asset>;
  readonly render?: Render;
}

/** The API and uploaded pictures belong to Laravel. */
const FOR_LARAVEL = /^\/(api|storage)\//;

export function createHandler({ api, assets, render }: HandlerOptions) {
  const cache = new PageCache();
  const showPage = createPages(cache, render);
  const passOn = createProxy(api, () => {
    cache.clear();
  });

  return (request: IncomingMessage, response: ServerResponse) => {
    const path = request.url?.split('?', 1)[0] ?? '/';
    setSecurityHeaders(response);
    if (FOR_LARAVEL.test(path)) {
      passOn(request, response);
      return;
    }

    if (request.method !== 'GET' && request.method !== 'HEAD') {
      response.writeHead(405, { Allow: 'GET, HEAD' }).end();
      return;
    }

    const asset = assets.get(path);
    if (asset) {
      sendAsset(asset, request, response);
      return;
    }

    showPage(request, response).catch((error: unknown) => {
      if (response.destroyed) return;
      console.error(error);
      if (!response.headersSent) response.writeHead(500, { 'Content-Type': 'text/plain' });
      response.end('Something went wrong. Please try again.');
    });
  };
}
