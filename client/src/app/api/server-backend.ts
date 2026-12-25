import { FetchBackend, type HttpRequest } from '@angular/common/http';
import { inject, REQUEST, Service } from '@angular/core';
import { API_URL } from '../../server/api-url';

/**
 * Sends the requests of a page that is rendered on the server straight to the API, in the name of the visitor. The rest
 * of the app does not notice: it asks for the same addresses as in the browser.
 */
@Service()
export class ServerBackend extends FetchBackend {
  private readonly visitor = inject(REQUEST);

  override handle(request: HttpRequest<unknown>) {
    const { pathname, search } = new URL(request.url);
    const cookie = this.visitor?.headers.get('cookie');
    return super.handle(
      request.clone({
        url: API_URL + pathname + search,
        setHeaders: cookie ? { cookie } : {},
      }),
    );
  }
}
