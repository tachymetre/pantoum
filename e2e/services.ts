import { createServer } from 'node:http';

/**
 * Stands in for YouTube and Spotify when the API wants to know what a song is called. So the tests get the same answers
 * every day. Whatever is not in here does not exist.
 */
const ANSWERS: Readonly<Record<string, unknown>> = {
  '/oembed https://www.youtube.com/watch?v=dQw4w9WgXcQ': {
    title: 'Rick Astley - Never Gonna Give You Up (Official Video) (4K Remaster)',
    author_name: 'Rick Astley',
  },
  '/oembed https://open.spotify.com/track/4uLU6hMCjMI75M1A2tKUQC': {
    title: 'Never Gonna Give You Up',
  },
  '/embed/track/4uLU6hMCjMI75M1A2tKUQC': page({ artists: [{ name: 'Rick Astley' }] }),
};

/** Spotify's player, as far as the API reads it. */
function page(entity: object): string {
  const data = JSON.stringify({ props: { pageProps: { state: { data: { entity } } } } });
  return `<!DOCTYPE html><script id="__NEXT_DATA__" type="application/json">${data}</script>`;
}

createServer(({ url = '/' }, response) => {
  const { pathname, searchParams } = new URL(url, 'http://localhost');
  const answer = ANSWERS[`${pathname} ${searchParams.get('url') ?? ''}`.trim()];
  response.statusCode = answer || pathname === '/' ? 200 : 404;
  response.end(typeof answer === 'string' ? answer : JSON.stringify(answer));
}).listen(Number(process.env['PORT']), '127.0.0.1');
