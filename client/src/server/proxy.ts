import { Agent, request as send, type IncomingMessage, type ServerResponse } from 'node:http';
import { pipeline } from 'node:stream';
import { acceptedEncoding, createCompressor } from './compression';

/** Shorter answers would hardly get smaller. */
const WORTH_COMPRESSING = 1000;

/**
 * Passes requests on to the API, so that the browser sees a single origin: no CORS, and cookies just work. Uploaded
 * pictures come the same way. Each of them has an address of its own, so browsers may keep them for good.
 */
export function createProxy(api: URL) {
  const agent = new Agent({ keepAlive: true });

  return (request: IncomingMessage, response: ServerResponse) => {
    const upstream = send({
      agent,
      host: api.hostname,
      port: api.port,
      method: request.method,
      path: request.url,
      headers: {
        ...request.headers,
        // The API answers uncompressed, because compressing is done here.
        'accept-encoding': 'identity',
        'x-forwarded-for': request.socket.remoteAddress,
        'x-forwarded-host': request.headers.host,
        'x-forwarded-proto': 'encrypted' in request.socket ? 'https' : 'http',
      },
    });

    upstream.on('response', (answer) => {
      const headers = { ...answer.headers };
      delete headers['x-powered-by'];
      delete headers.connection;
      if (request.url?.startsWith('/storage/pictures/') && answer.statusCode === 200) {
        headers['cache-control'] = 'public, max-age=31536000, immutable';
      }

      const isJson = headers['content-type']?.includes('json');
      const isLong = !(Number(headers['content-length']) < WORTH_COMPRESSING);
      const encoding = isJson && isLong ? acceptedEncoding(request) : undefined;
      if (!encoding || request.method === 'HEAD' || answer.statusCode === 304) {
        response.writeHead(answer.statusCode ?? 502, headers);
        pipeline(answer, response, () => undefined);
        return;
      }

      delete headers['content-length'];
      headers['content-encoding'] = encoding;
      headers.vary = 'Accept-Encoding';
      response.writeHead(answer.statusCode ?? 502, headers);
      pipeline(answer, createCompressor(encoding), response, () => undefined);
    });

    upstream.on('error', () => {
      if (response.headersSent) {
        response.destroy();
        return;
      }
      response.writeHead(502, { 'Content-Type': 'application/json' });
      response.end(JSON.stringify({ message: 'The API cannot be reached.' }));
    });

    response.on('close', () => upstream.destroy());
    request.pipe(upstream);
  };
}
