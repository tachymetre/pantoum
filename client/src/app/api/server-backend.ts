import { FetchBackend, type HttpBackend, type HttpRequest } from '@angular/common/http';
import { inject, REQUEST, Service } from '@angular/core';
import { API_URL } from '../../server/api-url';

/**
 * Sends the requests of a page that is rendered on the server straight to the API, in the name of the visitor. The rest
 * of the app does not notice: it asks for the same addresses as in the browser.
 */
@Service()
export class ServerBackend implements HttpBackend {
  private readonly backend = inject(FetchBackend);
  private readonly visitor = inject(REQUEST);

  handle(request: HttpRequest<unknown>) {
    const { pathname, search } = new URL(request.url);
    const cookie = this.visitor?.headers.get('cookie');
    return this.backend.handle(
      request.clone({
        url: API_URL + pathname + search,
        setHeaders: cookie ? { cookie } : {},
      }),
    );
  }
}
