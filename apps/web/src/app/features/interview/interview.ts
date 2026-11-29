import type { Mood } from '@ninti/shared';
import { ChangeDetectionStrategy, Component, computed, DestroyRef, effect, inject, signal, untracked } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { NgIcon } from '@ng-icons/core';
import { HlmButton } from '@spartan-ng/helm/button';
import { HlmTextarea } from '@spartan-ng/helm/textarea';
import { map } from 'rxjs';
import { InterviewAttempt } from '../../core/attempt/interview-attempt';
import { InterviewPanel } from './interview-panel/interview-panel';
import { RealtimeAvatar } from '../../core/avatar/realtime-avatar/realtime-avatar';
import { patientAgeLabel } from '../../core/patient/patient-age-label';
import { RealtimeCall } from '../../core/realtime/realtime-call';

@Component({
  selector: 'app-interview',
  imports: [FormsModule, InterviewPanel, HlmButton, HlmTextarea, NgIcon, RealtimeAvatar, RouterLink],
  providers: [RealtimeCall],
  templateUrl: './interview.html',
  styleUrl: './interview.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Interview {
  private readonly attempts = inject(InterviewAttempt);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);
  protected readonly call = inject(RealtimeCall);
  protected readonly caseId = toSignal(inject(ActivatedRoute).paramMap.pipe(
    map((params) => params.get('caseId')),
  ), { requireSync: true });
  protected readonly attempt = this.attempts.attempt;
  protected readonly activeAttempt = computed(() => {
    const attempt = this.attempt();
    return attempt?.finishedAt === null && attempt.caseId === this.caseId() ? attempt : null;
  });
  protected readonly inCall = computed(() => this.call.status() === 'connecting' || this.call.status() === 'connected');
  protected readonly statusLabel = computed(() => {
    switch (this.call.status()) {
      case 'connecting': return 'Connecting audio…';
      // TODO(data): "Patient speaking" needs a speaking signal from the call; the browser has none yet.
      case 'connected': return this.call.muted() ? 'Microphone muted' : 'Listening';
      case 'error': return 'Audio disconnected';
      default: return 'Microphone off';
    }
  });

  protected readonly statusState = computed(() => {
    const status = this.call.status();
    if (status === 'connected') return this.call.muted() ? 'muted' : 'live';
    return status;
  });
  private readonly now = signal(Date.now());
  protected readonly elapsed = computed(() => {
    const startedAt = this.attempt()?.startedAt;
    const seconds = startedAt ? Math.max(0, Math.floor((this.now() - startedAt) / 1000)) : 0;
    return `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`;
  });

  protected readonly coachCollapsed = signal(false);
  protected readonly ageLabel = patientAgeLabel;
  protected readonly moodLabels: Record<Mood, string> = { neutral: 'Calm', anxious: 'Anxious', sad: 'Low', irritated: 'Irritated', relieved: 'Relieved' };
  private readonly trustLabels = ['Wary', 'Guarded', 'Neutral', 'Open', 'Trusting'];
  protected readonly trustLevels = [0, 1, 2, 3, 4];
  /** Mood and trust for the overlay on the avatar; null until the call has a patient state. */
  protected readonly patientState = computed(() => {
    const mood = this.call.mood();
    const trust = this.call.trust();
    if (mood === null || trust === null) return null;
    return { mood, trust, trustLabel: this.trustLabels[Math.max(0, Math.min(4, trust))] };
  });
  /** The last few lines, newest at the bottom, so captions never crowd the avatar. */
  protected readonly captions = computed(() => this.call.transcript().slice(-4));
  private finishing = false;

  constructor() {
    const clock = setInterval(() => this.now.set(Date.now()), 1000);

    this.destroyRef.onDestroy(() => clearInterval(clock));
    effect(() => {
      if (!this.activeAttempt()) {
        if (!this.finishing && this.inCall()) untracked(() => void this.call.end());
        return;
      }
      if (this.call.status() === 'connected') this.attempts.start();
    });
    this.destroyRef.onDestroy(() => {
      if (this.finishing) return;
      if (this.inCall() || this.call.status() === 'error') void this.call.end();
      this.attempts.abandon();
    });
  }

  protected start(avatar: RealtimeAvatar): void {
    const attempt = this.activeAttempt();
    if (!attempt) return;
    avatar.resumeAudio();
    void this.call.start(attempt.avatar, attempt.caseId ?? undefined, attempt.personality.id, attempt.microphoneId);
  }

  protected setNotes(value: string): void {
    this.attempts.setNotes(value);
  }

  protected finish(): void {
    if (this.finishing) return;
    this.finishing = true;
    const attempt = this.attempts.finish({ coverage: this.call.coverage(), communication: this.call.tally(), moments: this.call.cues() });
    if (attempt) {
      void this.call.finish(attempt.notes).then((record) => this.attempts.setFeedback(attempt, record?.feedback ?? null, record?.id));
    } else {
      void this.call.end();
    }
    void this.router.navigate(['/feedback']);
  }
}
