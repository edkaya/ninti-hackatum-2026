import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  signal,
  untracked,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import type { PatientSummary } from '@ninti/shared';
import { distinctUntilChanged, map } from 'rxjs';
import { RealtimeAvatar } from '../../core/avatar/realtime-avatar/realtime-avatar';
import { CurrentPatient } from '../../core/patient/current-patient';
import { type CallStatus, RealtimeCall } from '../../core/realtime/realtime-call';

const statusLabels: Record<CallStatus, string> = {
  idle: 'The patient is waiting outside.',
  connecting: 'Entering the room…',
  connected: 'In consultation. Speak normally.',
  ended: 'Consultation ended.',
  error: 'The call could not be connected.',
};

@Component({
  selector: 'app-interview',
  imports: [RealtimeAvatar, RouterLink],
  providers: [RealtimeCall],
  templateUrl: './interview.html',
  styleUrl: './interview.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Interview {
  private readonly patients = inject(CurrentPatient);
  private readonly caseId = toSignal(
    inject(ActivatedRoute).paramMap.pipe(
      map((params) => params.get('caseId')),
      distinctUntilChanged(),
    ),
    { initialValue: null },
  );
  protected readonly call = inject(RealtimeCall);
  protected readonly patient = signal<PatientSummary | null>(null);
  protected readonly failed = signal(false);
  protected readonly statusLabel = computed(() => statusLabels[this.call.status()]);
  protected readonly inCall = computed(() =>
    ['connecting', 'connected'].includes(this.call.status()),
  );

  constructor() {
    effect((onCleanup) => {
      const id = this.caseId();
      this.patient.set(null);
      this.failed.set(false);
      const request = this.patients.load(id).subscribe({
        next: (patient) => this.patient.set(patient),
        error: () => this.failed.set(true),
      });
      onCleanup(() => {
        request.unsubscribe();
        if (untracked(this.inCall)) void this.call.end();
      });
    });
  }

  protected ageLabel(age: number): string {
    if (age === 0) return 'newborn';
    if (age < 1) return `${Math.round(age * 12)} months old`;
    return `${age} years old`;
  }

  protected start(avatar: RealtimeAvatar): void {
    const patient = this.patient();
    const id = this.caseId();
    if (!patient || (id !== null && id !== patient.caseId) || avatar.switchingAvatar()) return;
    avatar.resumeAudio();
    void this.call.start(undefined, id ?? undefined);
  }
}
