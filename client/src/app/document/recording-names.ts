import { HttpErrorResponse } from '@angular/common/http';
import { inject, Service } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { RecordingsApi } from '../api/recordings-api';
import type { RecordingName } from '../api/types';
import { Notice } from '../ui/notice';

/** Finds out what songs and videos are called, so that nobody has to type it. */
@Service()
export class RecordingNames {
  private readonly api = inject(RecordingsApi);
  private readonly notice = inject(Notice);

  /** @returns Nothing if nobody knows. Then authors can still write a name themselves. */
  async find(source: string): Promise<RecordingName | null> {
    try {
      return await firstValueFrom(this.api.name(source));
    } catch (error) {
      if (error instanceof HttpErrorResponse && error.status === 404) {
        const service = source.startsWith('youtube') ? 'YouTube' : 'Spotify';
        this.notice.show(
          `${service} does not let anybody play this here. Maybe it is private, or gone.`,
        );
      }
      return null;
    }
  }
}
