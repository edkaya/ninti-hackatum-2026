import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import type { PersonalitySummary } from '@ninti/shared';
import { catchError, of } from 'rxjs';

/** The behaviours a case can be played with, from `GET /api/personalities`. */
@Injectable({ providedIn: 'root' })
export class Personalities {
  private readonly http = inject(HttpClient);

  readonly list = toSignal(
    this.http.get<PersonalitySummary[]>('/api/personalities').pipe(catchError(() => of<PersonalitySummary[]>([]))),
    { initialValue: [] },
  );
}
