import { randomBytes } from 'node:crypto';
import type { ServerResponse } from 'node:http';

/** Stands in `index.html` where the nonce of a response belongs. */
const NONCE_PLACEHOLDER = '%csp-nonce%';

export function setSecurityHeaders(response: ServerResponse) {
  response.setHeader('X-Content-Type-Options', 'nosniff');
  response.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
}

/** Makes sure that only our own scripts run, even if someone managed to smuggle one into a page. */
export function protectPage(html: string, response: ServerResponse): string {
  const nonce = randomBytes(16).toString('base64');
  const policy = [
    `default-src 'self'`,
    `script-src 'self' 'nonce-${nonce}'`,
    // Posts bring their own colors in style attributes.
    `style-src 'self' 'unsafe-inline'`,
    `img-src 'self' data: blob:`,
    // Music and videos play from these, as soon as a visitor asks for it. `document/player.ts` has the same list.
    `frame-src https://www.youtube-nocookie.com https://open.spotify.com`,
    `object-src 'none'`,
    `base-uri 'self'`,
    `form-action 'self'`,
    `frame-ancestors 'none'`,
  ];
  response.setHeader('Content-Security-Policy', policy.join('; '));
  response.setHeader('Cross-Origin-Opener-Policy', 'same-origin');
  return html.replaceAll(`"${NONCE_PLACEHOLDER}"`, `"${nonce}"`);
}
