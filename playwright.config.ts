import { defineConfig, devices } from '@playwright/test';
import { resolve } from 'node:path';

const API_PORT = 8100;
const SERVICES_PORT = 8101;
const WEB_PORT = 4100;
const OFFLINE_PORT = 4101;

/** Pantoum on a day when nothing answers at the address of the API. */
export const OFFLINE_URL = `http://localhost:${OFFLINE_PORT}/`;

/** The tests run against the real thing: the built client, the real API, and a database of their own. */
export default defineConfig({
  testDir: 'e2e',
  fullyParallel: true,
  forbidOnly: Boolean(process.env['CI']),
  retries: process.env['CI'] ? 1 : 0,
  reporter: [['list'], ['html', { open: 'never' }]],
  use: {
    baseURL: `http://localhost:${WEB_PORT}`,
    // To see what happened in a test, run it again with `--trace on`.
    trace: 'on-first-retry',
    // Tests do not need to wait until something has moved. Those about motion change this.
    contextOptions: { reducedMotion: 'reduce' },
    // Lets you use a Chromium that is installed already, instead of the one from `npx playwright install chromium`.
    launchOptions: { executablePath: process.env['CHROMIUM_PATH'] },
  },
  projects: [
    { name: 'desktop', use: devices['Desktop Chrome'] },
    { name: 'phone', use: devices['Pixel 7'] },
  ],
  webServer: [
    {
      name: 'YouTube and Spotify',
      command: 'node e2e/services.ts',
      env: { PORT: `${SERVICES_PORT}` },
      url: `http://127.0.0.1:${SERVICES_PORT}/`,
      reuseExistingServer: false,
    },
    {
      name: 'API',
      cwd: 'server',
      command: [
        `php -r "touch('database/e2e.sqlite');"`,
        'php artisan migrate:fresh --seed --force',
        'php artisan storage:link --force',
        // Like `php artisan serve`, but without a parent process that would leave its workers behind.
        'cd public',
        `exec php -S 127.0.0.1:${API_PORT} ../vendor/laravel/framework/src/Illuminate/Foundation/resources/server.php`,
      ].join(' && '),
      env: {
        APP_ENV: 'testing',
        // Only for the tests, so it does not have to be a secret.
        APP_KEY: 'base64:cGFudG91bS1lMmUtdGVzdHMtcGFudG91bS1lMmUtMDE=',
        APP_DEBUG: 'false',
        // Real passwords take a quarter of a second each, on purpose. These are not real.
        BCRYPT_ROUNDS: '4',
        // Forgets everything after every request, so nobody is stopped for logging in too often.
        CACHE_STORE: 'array',
        DB_CONNECTION: 'sqlite',
        DB_DATABASE: resolve('server/database/e2e.sqlite'),
        PHP_CLI_SERVER_WORKERS: '4',
        SPOTIFY_URL: `http://127.0.0.1:${SERVICES_PORT}`,
        YOUTUBE_URL: `http://127.0.0.1:${SERVICES_PORT}`,
      },
      url: `http://127.0.0.1:${API_PORT}/up`,
      // This is where PHP writes its access log.
      stderr: 'ignore',
      reuseExistingServer: false,
    },
    {
      name: 'Web',
      command: 'node client/dist/server/server.mjs',
      env: { API_URL: `http://127.0.0.1:${API_PORT}`, PORT: `${WEB_PORT}` },
      url: `http://localhost:${WEB_PORT}/robots.txt`,
      reuseExistingServer: false,
    },
    {
      name: 'Web without API',
      command: 'node client/dist/server/server.mjs',
      env: { API_URL: 'http://127.0.0.1:1', PORT: `${OFFLINE_PORT}` },
      url: `${OFFLINE_URL}robots.txt`,
      reuseExistingServer: false,
    },
  ],
});
