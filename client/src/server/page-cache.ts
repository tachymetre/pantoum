/** What has become of an address, without the parts that are different every time. */
export interface Page {
  readonly status: number;
  readonly headers: readonly (readonly [name: string, value: string])[];
  readonly html: string;
}

/** So long, in milliseconds, a page is good enough for other guests. "Just now" is still true then. */
const FRESH = 10_000;

/** So many pages are kept. */
const LIMIT = 200;

/**
 * Guests all get to see the same, so a page that was made for one of them is good for the others, too. Whenever somebody
 * changes something, the request comes through this server, and all pages are made anew.
 */
export class PageCache {
  private readonly pages = new Map<string, { readonly page: Promise<Page>; readonly at: number }>();

  /** Guests who ask while the page is being made wait for the same one. */
  get(url: string, make: () => Promise<Page>): Promise<Page> {
    const known = this.pages.get(url);
    if (known && Date.now() - known.at < FRESH) return known.page;

    const page = make();
    this.pages.delete(url);
    this.pages.set(url, { page, at: Date.now() });
    const [oldest] = this.pages.keys();
    if (this.pages.size > LIMIT && oldest !== undefined) this.pages.delete(oldest);

    // What went wrong may work the next time.
    const forget = () => {
      if (this.pages.get(url)?.page === page) this.pages.delete(url);
    };
    page.then(({ status }) => {
      if (status >= 500) forget();
    }, forget);
    return page;
  }

  clear(): void {
    this.pages.clear();
  }
}
