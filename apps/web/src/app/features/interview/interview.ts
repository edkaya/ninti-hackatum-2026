import { NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, DestroyRef, effect, inject, signal, untracked } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { ButtonModule } from 'primeng/button';
import { CheckboxModule } from 'primeng/checkbox';
import { DrawerModule } from 'primeng/drawer';
import { TabsModule } from 'primeng/tabs';
import { TextareaModule } from 'primeng/textarea';
import { map } from 'rxjs';
import { InterviewAttempt } from '../../core/attempt/interview-attempt';
import { interviewTopics } from '../../core/attempt/interview-topics';
import { RealtimeAvatar } from '../../core/avatar/realtime-avatar/realtime-avatar';
import { viewportMatches } from '../../core/layout/viewport-matches';
import { patientAgeLabel } from '../../core/patient/patient-age-label';
import { RealtimeCall } from '../../core/realtime/realtime-call';

@Component({
  selector: 'app-interview',
  imports: [ButtonModule, CheckboxModule, DrawerModule, FormsModule, NgTemplateOutlet, RealtimeAvatar, RouterLink, TabsModule, TextareaModule],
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
  protected readonly compact = viewportMatches('(max-width: 1080px)');
  protected readonly inCall = computed(() => this.call.status() === 'connecting' || this.call.status() === 'connected');
  protected readonly statusLabel = computed(() => {
    switch (this.call.status()) {
      case 'connecting': return 'Connecting audio…';
      case 'connected': return this.call.muted() ? 'Microphone muted' : 'Microphone on';
      case 'error': return 'Audio disconnected';
      default: return 'Microphone off';
    }
  });

  protected readonly topics = interviewTopics;
  protected readonly ageLabel = patientAgeLabel;
  protected readonly tab = signal<string | number>('notes');
  protected readonly toolsOpen = signal(false);
  protected readonly hintsVisible = signal(false);
  private finishing = false;

  constructor() {
    effect(() => {
      if (!this.activeAttempt()) {
        if (this.inCall()) untracked(() => void this.call.end());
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
    void this.call.start(attempt.avatar, attempt.caseId ?? undefined, attempt.personality.id);
  }

  protected setNotes(value: string): void {
    this.attempts.setNotes(value);
  }

  protected markTopic(id: (typeof interviewTopics)[number]['id'], explored: boolean): void {
    this.attempts.markTopic(id, explored);
  }

  protected finish(): void {
    this.finishing = true;
    this.attempts.finish();
    void this.call.end();
    void this.router.navigate(['/feedback']);
  }
}
