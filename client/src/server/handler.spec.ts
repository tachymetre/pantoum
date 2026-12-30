// @vitest-environment node
import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { brotliCompressSync } from 'node:zlib';
import type { Mock } from 'vitest';
import { loadAssets } from './assets';
import { createHandler } from './handler';
import type { Render } from './pages';

const SCRIPT = 'console.log("Hello, Pantoum!");';

function makeAssets() {
  const folder = mkdtempSync(join(tmpdir(), 'pantoum-'));
  writeFileSync(join(folder, 'main-B7HK2LQA.js'), SCRIPT);
  writeFileSync(join(folder, 'main-B7HK2LQA.js.br'), brotliCompressSync(SCRIPT));
  writeFileSync(join(folder, 'chunk-D-ravIVu.js'), SCRIPT);
  writeFileSync(join(folder, 'lora-latin-DDB8C660.woff2'), 'letters');
  writeFileSync(join(folder, 'web-manifest.json'), '{}');
  writeFileSync(join(folder, 'robots.txt'), 'User-agent: *');
  writeFileSync(join(folder, 'secret.key'), 'not for you');
  const assets = loadAssets(folder);
  // They are in memory now.
  rmSync(folder, { recursive: true });
  return assets;
}

async function listen(handler: (request: IncomingMessage, response: ServerResponse) => void) {
  const server = createServer(handler);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address() as AddressInfo;
  return { server, url: `http://127.0.0.1:${port}` };
}

describe('the Node server', () => {
  const servers: Server[] = [];
  /** What the API gets to see. */
  let received: {
    method?: string;
    url?: string;
    headers: IncomingMessage['headers'];
    body: string;
  }[];
  let answer: (response: ServerResponse) => void;
  let render: Mock<Render>;
  let api: string;
  let web: string;

  beforeEach(async () => {
    received = [];
    answer = (response) => response.end('{}');
    render = vi.fn<Render>(() =>
      Promise.resolve(new Response('<script nonce="%csp-nonce%"></script>')),
    );

    const upstream = await listen((request, response) => {
      let body = '';
      request.on('data', (chunk: Buffer) => (body += chunk.toString()));
      request.on('end', () => {
        received.push({ method: request.method, url: request.url, headers: request.headers, body });
        answer(response);
      });
    });
    api = upstream.url;
    const handler = createHandler({
      api: new URL(api),
      assets: makeAssets(),
      render,
    });
    const server = await listen(handler);
    web = server.url;
    servers.push(upstream.server, server.server);
  });

  afterEach(() => {
    for (const server of servers.splice(0)) {
      server.close();
      server.closeAllConnections();
    }
  });

  describe('serves the files of the build', () => {
    it('compressed', async () => {
      const response = await fetch(`${web}/main-B7HK2LQA.js`, {
        headers: { 'accept-encoding': 'br' },
      });
      expect(response.headers.get('content-encoding')).toBe('br');
      expect(response.headers.get('content-type')).toBe('text/javascript; charset=utf-8');
      expect(await response.text()).toBe(SCRIPT);
    });

    it.each([
      ['main-B7HK2LQA.js', true],
      ['chunk-D-ravIVu.js', true],
      ['lora-latin-DDB8C660.woff2', true],
      ['web-manifest.json', false],
      ['robots.txt', false],
    ])('%s can be kept for good: %s', async (name, forGood) => {
      const response = await fetch(`${web}/${name}`);
      const expected = forGood ? 'public, max-age=31536000, immutable' : 'public, max-age=3600';
      expect(response.headers.get('cache-control')).toBe(expected);
    });

    it('as they are if there is no compressed copy that the browser understands', async () => {
      const response = await fetch(`${web}/main-B7HK2LQA.js`, {
        headers: { 'accept-encoding': 'gzip' },
      });
      expect(response.headers.has('content-encoding')).toBe(false);
      expect(await response.text()).toBe(SCRIPT);
    });

    it('whatever comes after the name', async () => {
      const response = await fetch(`${web}/robots.txt?anything`);
      expect(await response.text()).toBe('User-agent: *');
    });

    it('only once', async () => {
      const etag = (await fetch(`${web}/robots.txt`)).headers.get('etag') ?? '';
      const response = await fetch(`${web}/robots.txt`, { headers: { 'if-none-match': etag } });
      expect(response.status).toBe(304);
      expect(await response.text()).toBe('');
    });

    it('without a body if that is all that was asked for', async () => {
      const response = await fetch(`${web}/robots.txt`, { method: 'HEAD' });
      expect(response.headers.get('content-length')).toBe('13');
      expect(await response.text()).toBe('');
    });

    it('but no others', () => {
      const assets = makeAssets();
      expect(assets.has('/robots.txt')).toBe(true);
      expect(assets.has('/secret.key')).toBe(false);
    });
  });

  describe('passes on what is for the API', () => {
    it('with everything that the browser has sent', async () => {
      const response = await fetch(`${web}/api/v1/posts/7?x=%20y`, {
        method: 'PUT',
        headers: { cookie: 'session=abc', 'x-forwarded-for': '6.6.6.6' },
        body: '{"title":"Tiếng Việt 🦊"}',
      });
      expect(await response.json()).toEqual({});
      expect(received).toHaveLength(1);
      expect(received[0]).toMatchObject({
        method: 'PUT',
        url: '/api/v1/posts/7?x=%20y',
        body: '{"title":"Tiếng Việt 🦊"}',
        headers: {
          cookie: 'session=abc',
          // Nobody can pretend to be somebody else.
          'x-forwarded-for': '127.0.0.1',
          'x-forwarded-host': new URL(web).host,
          'x-forwarded-proto': 'http',
        },
      });
    });

    it('and hands back the answer', async () => {
      answer = (response) => {
        response.writeHead(422, {
          'Content-Type': 'application/json',
          'Set-Cookie': ['a=1', 'b=2'],
          'X-Powered-By': 'PHP',
        });
        response.end('{"message":"No."}');
      };
      const response = await fetch(`${web}/api/v1/posts`, { method: 'POST' });
      expect(response.status).toBe(422);
      expect(response.headers.getSetCookie()).toEqual(['a=1', 'b=2']);
      expect(response.headers.has('x-powered-by')).toBe(false);
      expect(response.headers.get('x-content-type-options')).toBe('nosniff');
      expect(await response.json()).toEqual({ message: 'No.' });
    });

    it('compressed if that is worth it', async () => {
      const long = JSON.stringify({ text: 'a'.repeat(5000) });
      for (const [body, encoding] of [
        ['{"text":"a"}', null],
        [long, 'br'],
      ] as const) {
        answer = (response) => {
          response.writeHead(200, {
            'Content-Type': 'application/json',
            'Content-Length': body.length,
          });
          response.end(body);
        };
        const response = await fetch(`${web}/api/v1/posts`, {
          headers: { 'accept-encoding': 'br' },
        });
        expect(response.headers.get('content-encoding')).toBe(encoding);
        expect(await response.text()).toBe(body);
      }
    });

    it('with pictures that browsers can keep', async () => {
      const cache = async (path: string) => (await fetch(web + path)).headers.get('cache-control');
      expect(await cache('/storage/pictures/abc/480.webp')).toBe(
        'public, max-age=31536000, immutable',
      );
      expect(await cache('/api/v1/posts')).toBeNull();
      answer = (response) => response.writeHead(404).end();
      expect(await cache('/storage/pictures/abc/480.webp')).toBeNull();
    });

    it('and admits it when nobody answers', async () => {
      servers[0]?.close();
      servers[0]?.closeAllConnections();
      const response = await fetch(`${web}/api/v1/posts`);
      expect(response.status).toBe(502);
      expect(await response.json()).toEqual({ message: 'The API cannot be reached.' });
    });
  });

  describe('renders all other pages', () => {
    it('and lets only their own scripts run', async () => {
      const load = async () => {
        const response = await fetch(`${web}/post/7`);
        const nonce = /nonce="(.{24})"/.exec(await response.text())?.[1] ?? '';
        return { nonce, policy: response.headers.get('content-security-policy') };
      };
      const [first, second] = [await load(), await load()];
      expect(first.policy).toContain(`script-src 'self' 'nonce-${first.nonce}';`);
      expect(second.policy).toContain(`script-src 'self' 'nonce-${second.nonce}';`);
      expect(first.nonce).not.toBe(second.nonce);
      expect(first.policy).toContain(
        'frame-src https://www.youtube-nocookie.com https://open.spotify.com;',
      );
    });

    it('but only shows them', async () => {
      const response = await fetch(`${web}/post/7`, { method: 'POST' });
      expect(response.status).toBe(405);
      expect(response.headers.get('allow')).toBe('GET, HEAD');
    });

    it('and keeps the reason to itself when that fails', async () => {
      const log = vi.spyOn(console, 'error').mockReturnValue();
      render.mockRejectedValueOnce(new Error('a secret'));
      const response = await fetch(`${web}/post/7`);
      expect(response.status).toBe(500);
      expect(await response.text()).toBe('Something went wrong. Please try again.');
      expect(log).toHaveBeenCalledOnce();
      // It has not been kept.
      expect((await fetch(`${web}/post/7`)).status).toBe(200);
    });

    it('with the status and the headers that the app wants', async () => {
      const gone = { status: 302, headers: { Location: '/login' } };
      render.mockResolvedValueOnce(new Response(null, gone));
      const response = await fetch(`${web}/write`, { redirect: 'manual' });
      expect(response.status).toBe(302);
      expect(response.headers.get('location')).toBe('/login');
      expect(response.headers.get('cache-control')).toBe('private, no-cache');
    });
  });

  describe('keeps pages for guests', () => {
    const visit = async (path = '/', cookie?: string) => {
      const response = await fetch(web + path, { headers: cookie ? { cookie } : {} });
      return response.text();
    };

    afterEach(() => {
      vi.useRealTimers();
    });

    it('and makes each of them only once', async () => {
      const pages = await Promise.all([visit(), visit(), visit()]);
      expect(new Set(pages).size).toBe(3);
      expect(render).toHaveBeenCalledTimes(1);
      await visit('/?tag=books');
      expect(render).toHaveBeenCalledTimes(2);
    });

    it('but not for users', async () => {
      await visit();
      await visit('/', 'session=abc');
      await visit('/', 'session=abc');
      expect(render).toHaveBeenCalledTimes(3);
      expect(render.mock.lastCall?.[0].headers.get('cookie')).toBe('session=abc');
      await visit();
      expect(render).toHaveBeenCalledTimes(3);
    });

    it('until something changes', async () => {
      await visit();
      await fetch(`${web}/api/v1/posts`);
      await visit();
      expect(render).toHaveBeenCalledTimes(1);
      await fetch(`${web}/api/v1/posts/7/like`, { method: 'PUT' });
      await visit();
      expect(render).toHaveBeenCalledTimes(2);
    });

    it('unless something changes while they are made', async () => {
      let finish: (page: Response) => void = () => undefined;
      render.mockReturnValueOnce(new Promise((resolve) => (finish = resolve)));
      const first = visit();
      await vi.waitFor(() => {
        expect(render).toHaveBeenCalledTimes(1);
      });
      await fetch(`${web}/api/v1/posts/7`, { method: 'DELETE' });
      finish(new Response('old'));
      expect(await first).toBe('old');
      expect(await visit()).not.toBe('old');
    });

    it('but not for long', async () => {
      vi.useFakeTimers({ toFake: ['Date'] });
      await visit();
      vi.advanceTimersByTime(9_000);
      await visit();
      expect(render).toHaveBeenCalledTimes(1);
      vi.advanceTimersByTime(1_000);
      await visit();
      expect(render).toHaveBeenCalledTimes(2);
    });

    it('and not too many of them', async () => {
      for (let i = 0; i <= 200; i++) await visit(`/post/${i}`);
      await visit('/post/200');
      expect(render).toHaveBeenCalledTimes(201);
      await visit('/post/0');
      expect(render).toHaveBeenCalledTimes(202);
    });

    it('if they are fine', async () => {
      render.mockResolvedValueOnce(new Response('The API is away', { status: 503 }));
      expect(await visit()).toBe('The API is away');
      expect(await visit()).toContain('nonce');
    });
  });
});
