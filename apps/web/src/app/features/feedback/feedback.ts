import { HttpClient } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import type { InterviewRecord } from '@ninti/shared';
import { catchError, map, of, startWith, switchMap } from 'rxjs';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { NgIcon } from '@ng-icons/core';
import { HlmButton } from '@spartan-ng/helm/button';
import { InterviewAttempt, type ReviewedAttempt } from '../../core/attempt/interview-attempt';
import { coverageAreas, signalCopy, signalOrder } from '../../core/attempt/coverage-areas';
import { avatarPortraitUrl } from '../../core/avatar/avatar-presets';
import { scoreTone } from '../../core/attempt/score-tone';

@Component({
  selector: 'app-feedback',
  imports: [HlmButton, NgIcon, RouterLink],
  templateUrl: './feedback.html',
  styleUrl: './feedback.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Feedback {
  private readonly attempts = inject(InterviewAttempt);
  private readonly http = inject(HttpClient);
  /** `/feedback/:interviewId` shows a stored interview from the door note's history; `/feedback` the one just finished. */
  private readonly stored = toSignal(inject(ActivatedRoute).paramMap.pipe(
    map((params) => params.get('interviewId')),
    switchMap((id) => id === null ? of({ status: 'none' as const }) : this.http.get<InterviewRecord>(`/api/interviews/${encodeURIComponent(id)}`).pipe(
      map((record) => ({ status: 'ready' as const, attempt: fromRecord(record) })),
      catchError(() => of({ status: 'error' as const })),
      startWith({ status: 'loading' as const }),
    )),
  ), { initialValue: { status: 'none' as const } });
  protected readonly loadState = computed(() => this.stored().status);
  private readonly reviewed = computed((): ReviewedAttempt | null => {
    const stored = this.stored();
    if (stored.status === 'ready') return stored.attempt;
    if (stored.status !== 'none') return null;
    const attempt = this.attempts.attempt();
    if (!attempt || attempt.startedAt === null || attempt.finishedAt === null) return null;
    return { ...attempt, startedAt: attempt.startedAt, finishedAt: attempt.finishedAt };
  });
  protected readonly review = computed(() => {
    const attempt = this.reviewed();
    if (!attempt) return null;

    const seconds = Math.round(Math.max(0, attempt.finishedAt - attempt.startedAt) / 1000);
    return {
      attempt,
      duration: `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`,
      covered: coverageAreas.filter(({ id }) => attempt.coverage[id] !== 'notYet').map((area) => ({ ...area, followedUp: attempt.coverage[area.id] === 'followedUp' })),
      followUps: coverageAreas.filter(({ id }) => attempt.coverage[id] === 'notYet').slice(0, 3),
      communication: signalOrder.map((signal) => ({
        signal, count: attempt.communication[signal], label: signalCopy[signal].chip, watch: signalCopy[signal].watch,
      })),
      // Your own words: up to three moments to keep (empathy, summaries, open questions) and three to improve.
      keep: attempt.moments.filter((m) => !m.signals.some((s) => signalCopy[s].watch) && m.signals.some((s) => s === 'empathy')).slice(0, 3)
        .map((m) => { const shown = m.signals.filter((s) => s === 'empathy'); return { quote: m.quote, chips: shown.map((s) => signalCopy[s].chip), tip: signalCopy[shown[0]].tip }; }),
      improve: attempt.moments.filter((m) => m.signals.some((s) => signalCopy[s].watch)).slice(0, 3)
        .map((m) => {
          const watched = m.signals.find((s) => signalCopy[s].watch)!;
          return { quote: m.quote, chips: m.signals.filter((s) => signalCopy[s].watch).map((s) => signalCopy[s].chip), tip: signalCopy[watched].tip };
        }),
    };
  });

  protected readonly precisionLabels = {
    precise: 'Precise',
    mixed: 'Mixed precision',
    unfocused: 'Unfocused',
    insufficient: 'Too few questions to assess',
    unavailable: 'Assessment unavailable',
  };
  protected readonly diagnosisLabels = {
    identified: 'Identified',
    considered: 'Considered as a possibility',
    incorrect: 'A different diagnosis was concluded',
    'not-stated': 'No matching diagnosis stated',
    unavailable: 'Assessment unavailable',
  };
  protected readonly factLabels = {
    revealed: 'Revealed',
    partial: 'Partly revealed',
    hidden: 'Stayed hidden',
  };

  protected readonly total = coverageAreas.length;
  /** Missed first: that is what the student can act on next time. */
  protected readonly factFilter = signal<'missed' | 'partial' | 'revealed' | 'all'>('missed');
  private readonly facts = computed(() => this.reviewed()?.feedback?.facts ?? []);
  protected readonly factFilters = computed(() => {
    const facts = this.facts();
    const count = (status: string) => facts.filter((fact) => fact.status === status).length;
    return [
      { id: 'missed' as const, label: 'Missed', count: count('hidden') },
      { id: 'partial' as const, label: 'Partly', count: count('partial') },
      { id: 'revealed' as const, label: 'Revealed', count: count('revealed') },
      { id: 'all' as const, label: 'All', count: facts.length },
    ];
  });
  protected readonly visibleFacts = computed(() => {
    const status = { missed: 'hidden', partial: 'partial', revealed: 'revealed', all: null }[this.factFilter()];
    return this.facts()
      .filter((fact) => !status || fact.status === status)
      .sort((a, b) => Number(b.critical) - Number(a.critical));
  });

  protected readonly portraitUrl = avatarPortraitUrl;
  protected readonly tone = scoreTone;

  protected retryLink(caseId: string | null): string[] {
    return caseId === null ? ['/consultation'] : ['/consultation', caseId];
  }
}

function fromRecord(record: InterviewRecord): ReviewedAttempt {
  return {
    patient: record.patient,
    caseId: record.caseId,
    avatar: record.avatar,
    personality: record.personality,
    notes: record.notes,
    coverage: record.coverage,
    communication: record.communication,
    moments: record.moments,
    feedback: record.feedback,
    interviewId: record.id,
    startedAt: Date.parse(record.startedAt),
    finishedAt: Date.parse(record.finishedAt),
  };
}
