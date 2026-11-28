import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import type { PatientSummary } from '@ninti/shared';

@Injectable({ providedIn: 'root' })
export class CurrentPatient {
  private readonly http = inject(HttpClient);

  load(caseId: string | null) {
    const url =
      caseId === null ? '/api/patient' : `/api/cases/${encodeURIComponent(caseId)}/door-note`;
    return this.http.get<PatientSummary>(url);
  }
}
