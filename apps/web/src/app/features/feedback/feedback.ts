import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { NgIcon } from '@ng-icons/core';
import { HlmButton } from '@spartan-ng/helm/button';
import { InterviewAttempt } from '../../core/attempt/interview-attempt';
import { coverageAreas, signalCopy, signalOrder } from '../../core/attempt/coverage-areas';
import { avatarPortraitUrl } from '../../core/avatar/avatar-presets';

@Component({
  selector: 'app-feedback',
  imports: [HlmButton, NgIcon, RouterLink],
  templateUrl: './feedback.html',
  styleUrl: './feedback.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Feedback {
  private readonly attempts = inject(InterviewAttempt);
  protected readonly review = computed(() => {
    const attempt = this.attempts.attempt();
    if (!attempt || attempt.startedAt === null || attempt.finishedAt === null) return null;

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
  private readonly facts = computed(() => this.attempts.attempt()?.feedback?.facts ?? []);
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

  protected retryLink(caseId: string | null): string[] {
    return caseId === null ? ['/consultation'] : ['/consultation', caseId];
  }
}
