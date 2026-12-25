import { Service } from '@angular/core';
import type { PreloadingStrategy, Route } from '@angular/router';
import { EMPTY, type Observable } from 'rxjs';

/**
 * Loads the pages that readers may open next, once the first one is there. The editor is much larger than all of them
 * together, so it has to wait until somebody wants to write.
 */
@Service()
export class ReadersFirst implements PreloadingStrategy {
  preload(route: Route, load: () => Observable<unknown>): Observable<unknown> {
    return route.data?.['isForReaders'] ? load() : EMPTY;
  }
}
