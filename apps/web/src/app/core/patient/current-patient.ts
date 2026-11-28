import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import type { PatientSummary } from '@ninti/shared';
import { catchError, of } from 'rxjs';

/** Who the student is about to meet: the door note and avatar, never case facts. */
@Injectable({ providedIn: 'root' })
export class CurrentPatient {
  private readonly http = inject(HttpClient);

  readonly summary = toSignal(
    this.http.get<PatientSummary>('/api/patient').pipe(catchError(() => of(null))),
    { initialValue: null },
  );
}
