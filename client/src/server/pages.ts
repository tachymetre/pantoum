import { AngularNodeAppEngine } from '@angular/ssr/node';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { acceptedEncoding, compress } from './compression';
import type { Page, PageCache } from './page-cache';
import { protectPage } from './security';

export type Render = (request: Request) => Promise<Response | null>;

/** The origin that the app sees while it is rendered here. Nothing is ever requested from it. */
const ORIGIN = 'http://localhost';

function createRenderer(): Render {
  const engine = new AngularNodeAppEngine();
  return (request) => engine.handle(request);
}

export function createPages(cache: PageCache, render: Render = createRenderer()) {
  const make = async (url: string, visitor?: RequestInit): Promise<Page> => {
    const page = await render(new Request(url, visitor));
    if (!page) throw new Error(`There is no page for ${url}`);
    return { status: page.status, headers: [...page.headers], html: await page.text() };
  };

  return async (request: IncomingMessage, response: ServerResponse) => {
    const url = `${ORIGIN}${request.url}`;
    if (!URL.canParse(url)) {
      response.writeHead(400).end();
      return;
    }

    // A page depends on its address and on the visitor's cookies, and on nothing else that a browser sends.
    const { cookie } = request.headers;
    let page: Page;
    if (cookie) {
      const aborted = new AbortController();
      response.on('close', () => aborted.abort());
      page = await make(url, { headers: { cookie }, signal: aborted.signal });
    } else {
      page = await cache.get(url, () => make(url));
    }
    if (response.destroyed) return;

    for (const [name, value] of page.headers) response.setHeader(name, value);
    response.setHeader('Cache-Control', 'private, no-cache');
    response.setHeader('Vary', 'Accept-Encoding');
    response.statusCode = page.status;

    const html = protectPage(page.html, response);
    const encoding = acceptedEncoding(request);
    if (encoding) response.setHeader('Content-Encoding', encoding);
    const body = encoding ? await compress(html, encoding) : Buffer.from(html);
    response.setHeader('Content-Length', body.length);
    response.end(request.method === 'HEAD' ? undefined : body);
  };
}
