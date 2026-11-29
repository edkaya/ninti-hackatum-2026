import { ChangeDetectionStrategy, Component, computed, inject, linkedSignal, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import type { CasePlan, PatientSummary, PersonalityId } from '@ninti/shared';
import { HttpClient } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
import { NgIcon } from '@ng-icons/core';
import { HlmButton } from '@spartan-ng/helm/button';
import { BehaviorSubject, catchError, combineLatest, distinctUntilChanged, map, of, startWith, switchMap } from 'rxjs';
import { InterviewAttempt } from '../../core/attempt/interview-attempt';
import { CurrentPatient } from '../../core/patient/current-patient';
import { Personalities } from '../../core/patient/personalities';
import { patientAgeLabel } from '../../core/patient/patient-age-label';
import { avatarPortraitUrl } from '../../core/avatar/avatar-presets';
import { MicrophoneCheck } from './microphone-check/microphone-check';
import { areaOfCategory, coverageAreas } from '../../core/attempt/coverage-areas';

type DoorNoteState =
  | { status: 'loading' | 'unavailable' }
  | { status: 'ready'; patient: PatientSummary; caseId: string | null };

@Component({
  selector: 'app-door-note',
  imports: [HlmButton, MicrophoneCheck, NgIcon, RouterLink],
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
  protected readonly microphoneId = signal('');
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
  protected readonly personality = computed(() => this.personalities().find(({ id }) => id === this.personalityId()));
  protected readonly vitals = computed(() => {
    const vitals = this.ready()?.doorNote.vitals;
    const list = Object.entries(vitals ?? {}).map(([name, value]) => ({ name, value }));
    return list.length ? list : null;
  });

  private readonly http = inject(HttpClient);
  protected readonly placeholderRows = [72, 55, 84, 46, 66, 58];
  /** Hidden again whenever the case changes. */
  protected readonly casePlan = linkedSignal<PatientSummary | null, { status: 'hidden' | 'loading' | 'error' } | { status: 'ready'; plan: CasePlan }>({
    source: () => this.ready(),
    computation: () => ({ status: 'hidden' }),
  });

  /** The case by history area, in interview order; everyday normal answers last. Key facts first in each group. */
  protected readonly planGroups = computed(() => {
    const plan = this.casePlan();
    if (plan.status !== 'ready') return [];
    const facts = plan.plan.facts;
    const byKey = (a: { key: boolean }, b: { key: boolean }) => Number(b.key) - Number(a.key);
    const groups = coverageAreas.map((area) => ({
      id: area.id as string,
      label: area.label,
      facts: facts.filter((fact) => !fact.normal && areaOfCategory[fact.category] === area.id).sort(byKey),
    }));
    groups.push({ id: 'normal', label: 'Everyday answers', facts: facts.filter((fact) => fact.normal) });
    return groups.filter((group) => group.facts.length);
  });

  protected async revealPlan(caseId: string): Promise<void> {
    this.casePlan.set({ status: 'loading' });
    try {
      const plan = await firstValueFrom(this.http.get<CasePlan>(`/api/cases/${encodeURIComponent(caseId)}/plan`));
      this.casePlan.set({ status: 'ready', plan });
    } catch {
      this.casePlan.set({ status: 'error' });
    }
  }

  protected hidePlan(): void {
    this.casePlan.set({ status: 'hidden' });
  }

  protected reload(): void {
    this.refresh.next();
  }

  protected choosePersonality(value: string): void {
    this.personalityId.set(value as PersonalityId);
  }

  protected enter(patient: PatientSummary, caseId: string | null): void {
    const personality = this.personality();
    if (!personality) return;
    // Avatar choice is hidden for now; the case's default avatar still drives the 3D stage and the voice.
    this.attempts.prepare(patient, caseId, {
      personality,
      avatar: patient.defaults.avatar,
      microphoneId: this.microphoneId() || undefined,
    });
    void this.router.navigate(caseId === null ? ['/interview'] : ['/interview', caseId]);
  }
}
