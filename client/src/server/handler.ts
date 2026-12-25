import type { IncomingMessage, ServerResponse } from 'node:http';
import { sendAsset, type Asset } from './assets';
import { createPageRenderer } from './pages';
import { createProxy } from './proxy';
import { setSecurityHeaders } from './security';

export interface HandlerOptions {
  readonly api: URL;
  readonly assets: ReadonlyMap<string, Asset>;
  readonly renderPage?: (request: IncomingMessage, response: ServerResponse) => Promise<void>;
}

/** The API and uploaded pictures belong to Laravel. */
const FOR_LARAVEL = /^\/(api|storage)\//;

export function createHandler({ api, assets, renderPage = createPageRenderer() }: HandlerOptions) {
  const passOn = createProxy(api);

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

    renderPage(request, response).catch((error: unknown) => {
      if (response.destroyed) return;
      console.error(error);
      if (!response.headersSent) response.writeHead(500, { 'Content-Type': 'text/plain' });
      response.end('Something went wrong. Please try again.');
    });
  };
}
