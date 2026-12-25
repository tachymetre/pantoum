import { AngularNodeAppEngine } from '@angular/ssr/node';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { acceptedEncoding, compress } from './compression';
import { protectPage } from './security';

/** The origin that the app sees while it is rendered here. Nothing is ever requested from it. */
const ORIGIN = 'http://localhost';

export function createPageRenderer() {
  const engine = new AngularNodeAppEngine();

  return async (request: IncomingMessage, response: ServerResponse) => {
    const url = `${ORIGIN}${request.url}`;
    if (!URL.canParse(url)) {
      response.writeHead(400).end();
      return;
    }

    const aborted = new AbortController();
    response.on('close', () => aborted.abort());
    // A page depends on its address and on the visitor's cookies, and on nothing else that a browser sends.
    const { cookie } = request.headers;
    const headers = cookie ? { cookie } : undefined;
    const page = await engine.handle(new Request(url, { headers, signal: aborted.signal }));
    if (response.destroyed) return;
    if (!page) throw new Error(`There is no page for ${request.url}`);

    page.headers.forEach((value, name) => response.setHeader(name, value));
    response.setHeader('Cache-Control', 'private, no-cache');
    response.setHeader('Vary', 'Accept-Encoding');
    response.statusCode = page.status;

    const html = protectPage(await page.text(), response);
    const encoding = acceptedEncoding(request);
    if (encoding) response.setHeader('Content-Encoding', encoding);
    const body = encoding ? await compress(html, encoding) : Buffer.from(html);
    response.setHeader('Content-Length', body.length);
    response.end(request.method === 'HEAD' ? undefined : body);
  };
}
