import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import type { PatientSummary } from '@ninti/shared';
import { ButtonModule } from 'primeng/button';
import { BehaviorSubject, catchError, combineLatest, distinctUntilChanged, map, of, startWith, switchMap } from 'rxjs';
import { InterviewAttempt } from '../../core/attempt/interview-attempt';
import { avatarPortraitUrl } from '../../core/avatar/avatar-presets';
import { CurrentPatient } from '../../core/patient/current-patient';
import { patientAgeLabel } from '../../core/patient/patient-age-label';

type DoorNoteState =
  | { status: 'loading' | 'unavailable' }
  | { status: 'ready'; patient: PatientSummary; caseId: string | null };

@Component({
  selector: 'app-door-note',
  imports: [ButtonModule, RouterLink],
  templateUrl: './door-note.html',
  styleUrl: './door-note.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DoorNote {
  private readonly patients = inject(CurrentPatient);
  private readonly attempts = inject(InterviewAttempt);
  private readonly router = inject(Router);
  private readonly refresh = new BehaviorSubject<void>(undefined);
  private readonly caseId = inject(ActivatedRoute).paramMap.pipe(
    map((params) => params.get('caseId')),
    distinctUntilChanged(),
  );

  protected readonly portraitUrl = avatarPortraitUrl;
  protected readonly ageLabel = patientAgeLabel;
  protected readonly state = toSignal(combineLatest([this.caseId, this.refresh]).pipe(
    switchMap(([caseId]) => this.patients.load(caseId).pipe(
      map((patient): DoorNoteState => ({ status: 'ready', patient, caseId })),
      catchError(() => of<DoorNoteState>({ status: 'unavailable' })),
      startWith<DoorNoteState>({ status: 'loading' }),
    )),
  ), { initialValue: { status: 'loading' } satisfies DoorNoteState });

  protected reload(): void {
    this.refresh.next();
  }

  protected enter(patient: PatientSummary, caseId: string | null): void {
    this.attempts.prepare(patient, caseId);
    void this.router.navigate(caseId === null ? ['/interview'] : ['/interview', caseId]);
  }
}
