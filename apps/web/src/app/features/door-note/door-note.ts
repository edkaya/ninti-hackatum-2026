import { ChangeDetectionStrategy, Component, computed, inject, linkedSignal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import type { AvatarName, PatientSummary, PersonalityId } from '@ninti/shared';
import { ButtonModule } from 'primeng/button';
import { BehaviorSubject, catchError, combineLatest, distinctUntilChanged, map, of, startWith, switchMap } from 'rxjs';
import { InterviewAttempt } from '../../core/attempt/interview-attempt';
import { avatarPortraitUrl } from '../../core/avatar/avatar-presets';
import { CurrentPatient } from '../../core/patient/current-patient';
import { Personalities } from '../../core/patient/personalities';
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
  private readonly route = inject(ActivatedRoute);
  protected readonly personalities = inject(Personalities).list;
  private readonly requestedPersonality = toSignal(this.route.queryParamMap.pipe(map((params) => params.get('personality'))));
  private readonly caseId = this.route.paramMap.pipe(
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

  private readonly ready = computed(() => {
    const state = this.state();
    return state.status === 'ready' ? state.patient : null;
  });

  /** Starts from the case defaults (or a "try again as" link) and follows the student's choice. */
  protected readonly personalityId = linkedSignal<PersonalityId | null>(() => {
    const requested = this.requestedPersonality();
    if (requested && this.personalities().some((personality) => personality.id === requested)) return requested as PersonalityId;
    return this.ready()?.defaults.personalityId ?? null;
  });
  protected readonly avatar = linkedSignal<AvatarName | null>(() => this.ready()?.defaults.avatar ?? null);
  protected readonly personality = computed(() => this.personalities().find(({ id }) => id === this.personalityId()));

  protected reload(): void {
    this.refresh.next();
  }

  protected choosePersonality(value: string): void {
    this.personalityId.set(value as PersonalityId);
  }

  protected chooseAvatar(value: string, patient: PatientSummary): void {
    const avatar = patient.compatibleAvatars.find((name) => name === value);
    if (avatar) this.avatar.set(avatar);
  }

  protected enter(patient: PatientSummary, caseId: string | null): void {
    const personality = this.personality();
    const avatar = this.avatar();
    if (!personality || !avatar) return;
    this.attempts.prepare(patient, caseId, { personality, avatar });
    void this.router.navigate(caseId === null ? ['/interview'] : ['/interview', caseId]);
  }
}
