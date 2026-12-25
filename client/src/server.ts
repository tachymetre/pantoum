import { createNodeRequestHandler, isMainModule } from '@angular/ssr/node';
import { createServer } from 'node:http';
import { join } from 'node:path';
import { API_URL } from './server/api-url';
import { loadAssets } from './server/assets';
import { createHandler } from './server/handler';

const handler = createHandler({
  api: new URL(API_URL),
  assets: loadAssets(join(import.meta.dirname, '../browser')),
});

/** Used by the development server of the Angular CLI. */
export const reqHandler = createNodeRequestHandler(handler);

if (isMainModule(import.meta.url)) {
  const port = Number(process.env['PORT'] ?? 4000);
  createServer(handler).listen(port, () => {
    console.log(`Pantoum is running at http://localhost:${port}`);
  });
}
