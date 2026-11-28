import { HttpClient } from '@angular/common/http';
import { JsonPipe } from '@angular/common';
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
import type { CaseDoorNote } from '@ninti/shared';
import { distinctUntilChanged, firstValueFrom, map } from 'rxjs';
import { RealtimeAvatar } from '../../core/avatar/realtime-avatar/realtime-avatar';
import { type CallStatus, RealtimeCall } from '../../core/realtime/realtime-call';

const patientSections: Record<string, string> = {
  doorNote: 'Patient details',
  meta: 'Diagnosis and case overview',
  facts: 'Symptoms and clinical facts',
  sourceEvidence: 'Medical history, examination and tests',
  persona: 'Speaker and avatar',
  fallbacks: 'Patient response rules',
  source: 'Source record',
  id: 'Case ID',
  version: 'Version',
  status: 'Status',
};

const statusLabels: Record<CallStatus, string> = {
  idle: 'Ready to start.',
  connecting: 'Entering the room…',
  connected: 'In consultation. Speak normally.',
  ended: 'Consultation ended.',
  error: 'The call could not be connected.',
};

@Component({
  selector: 'app-interview',
  imports: [JsonPipe, RealtimeAvatar, RouterLink],
  providers: [RealtimeCall],
  templateUrl: './interview.html',
  styleUrl: './interview.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Interview {
  private readonly http = inject(HttpClient);
  private readonly caseId = toSignal(
    inject(ActivatedRoute).paramMap.pipe(
      map((params) => params.get('caseId')),
      distinctUntilChanged(),
    ),
  );
  protected readonly call = inject(RealtimeCall);
  protected readonly statusLabel = computed(() => statusLabels[this.call.status()]);
  protected readonly inCall = computed(() =>
    ['connecting', 'connected'].includes(this.call.status()),
  );
  protected readonly doorNote = signal<CaseDoorNote | null>(null);
  protected readonly doorNoteError = signal(false);
  protected readonly debugAvailable = signal(false);
  protected readonly debugEnabled = signal(false);
  protected readonly debugData = signal<Record<string, unknown> | null>(null);
  protected readonly debugSections = computed(() => {
    const data = this.debugData();
    if (!data) return [];
    const keys = new Set([...Object.keys(patientSections), ...Object.keys(data)]);
    return [...keys]
      .filter((key) => Object.hasOwn(data, key))
      .map((key) => ({
        key,
        label: patientSections[key] ?? key,
        value: data[key],
      }));
  });
  protected readonly debugError = signal(false);

  constructor() {
    void firstValueFrom(this.http.get<{ enabled: boolean }>('/api/cases/debug-status'))
      .then(({ enabled }) => this.debugAvailable.set(enabled))
      .catch(() => this.debugAvailable.set(false));

    effect((onCleanup) => {
      const id = this.caseId();
      this.doorNote.set(null);
      this.doorNoteError.set(false);
      this.debugEnabled.set(false);
      if (!id) return;
      const request = this.http
        .get<CaseDoorNote>(`/api/cases/${encodeURIComponent(id)}/door-note`)
        .subscribe({
          next: (note) => this.doorNote.set(note),
          error: () => this.doorNoteError.set(true),
        });
      onCleanup(() => {
        request.unsubscribe();
        if (untracked(this.inCall)) void this.call.end();
      });
    });

    effect((onCleanup) => {
      const id = this.caseId();
      this.debugData.set(null);
      this.debugError.set(false);
      if (!id || !this.debugAvailable() || !this.debugEnabled()) return;
      const request = this.http
        .get<Record<string, unknown>>(`/api/cases/${encodeURIComponent(id)}/debug`)
        .subscribe({
          next: (entry) => this.debugData.set(entry),
          error: () => this.debugError.set(true),
        });
      onCleanup(() => request.unsubscribe());
    });
  }

  protected openPatientInfo(dialog: HTMLDialogElement): void {
    dialog.showModal();
    this.debugEnabled.set(true);
  }

  protected start(entry: CaseDoorNote, avatar: RealtimeAvatar): void {
    if (this.caseId() !== entry.id || !entry.avatar) return;
    avatar.resumeAudio();
    void this.call.start(entry.avatar, entry.id);
  }
}
