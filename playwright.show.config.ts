import { defineConfig } from '@playwright/test';
import type { Options } from './e2e/fixtures';
import config from './playwright.config';

/**
 * The same tests, for people who want to watch: in a window, one after the other, and slow enough to follow. A pointer
 * shows where they click, and a corner says what they are up to. There is also a video of each of them in test-results.
 */
export default defineConfig<Options>(config, {
  // Windows that are open at the same time would take the mouse away from each other.
  workers: 1,
  timeout: 120_000,
  use: {
    headless: false,
    keyDelay: 60,
    launchOptions: { ...config.use?.launchOptions, slowMo: 300 },
    video: {
      mode: 'on',
      size: { width: 1280, height: 720 },
      show: {
        // The step says more than the call that Playwright would show for every click.
        actions: { cursor: 'pointer', duration: 700, style: { title: 'display: none' } },
        test: { level: 'step', position: 'bottom-left', fontSize: 18 },
      },
    },
  },
});
