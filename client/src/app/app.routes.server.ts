import { RenderMode, type ServerRoute } from '@angular/ssr';

/** Every page depends on who is asking, and most on what was written a moment ago. */
export const serverRoutes: ServerRoute[] = [{ path: '**', renderMode: RenderMode.Server }];
