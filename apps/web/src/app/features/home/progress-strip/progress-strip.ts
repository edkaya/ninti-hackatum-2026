import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { NgIcon } from '@ng-icons/core';
import type { InterviewRecordSummary, PatientSummary } from '@ninti/shared';
import { scoreTone } from '../../../core/attempt/score-tone';
import { avatarPortraitUrl } from '../../../core/avatar/avatar-presets';

/** The practice loop on Home: last interview, progress over time, and who to see next. */
@Component({
  selector: 'app-progress-strip',
  imports: [NgIcon, RouterLink],
  templateUrl: './progress-strip.html',
  styleUrl: './progress-strip.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ProgressStrip {
  readonly cases = input.required<PatientSummary[]>();
  /** Newest first; the strip stays hidden while it is empty. */
  readonly interviews = input.required<InterviewRecordSummary[]>();

  protected readonly portraitUrl = avatarPortraitUrl;
  protected readonly tone = scoreTone;
  protected readonly latest = computed(() => this.interviews()[0] ?? null);

  protected readonly progress = computed(() => {
    const scores = this.interviews().map((entry) => entry.weightedPercent).filter((score): score is number => score !== null);
    if (!scores.length) return { count: this.interviews().length, average: null, best: null, trend: '' };
    const recent = scores.slice(0, 10).reverse();
    const step = recent.length > 1 ? 100 / (recent.length - 1) : 0;
    return {
      count: this.interviews().length,
      average: Math.round(scores.reduce((sum, score) => sum + score, 0) / scores.length),
      best: Math.max(...scores),
      // Oldest to newest, scaled into a 100 × 32 box.
      trend: recent.map((score, index) => `${(index * step).toFixed(1)},${(32 - (score / 100) * 30 - 1).toFixed(1)}`).join(' '),
      single: recent.length === 1,
    };
  });

  /** A patient not seen yet; otherwise the one with the lowest score. */
  protected readonly next = computed(() => {
    const seen = new Map<string, number>();
    for (const entry of this.interviews()) {
      const score = entry.weightedPercent ?? 0;
      seen.set(entry.caseId, Math.max(seen.get(entry.caseId) ?? 0, score));
    }
    const unseen = this.cases().find((entry) => !seen.has(entry.caseId));
    if (unseen) return { patient: unseen, reason: 'You haven’t seen this patient yet.' };
    const weakest = [...this.cases()].sort((a, b) => (seen.get(a.caseId) ?? 0) - (seen.get(b.caseId) ?? 0))[0];
    return weakest ? { patient: weakest, reason: `Your best here is ${seen.get(weakest.caseId) ?? 0}%. Try to beat it.` } : null;
  });

  protected when(iso: string): string {
    const date = new Date(iso);
    const today = new Date().toDateString() === date.toDateString();
    const time = new Intl.DateTimeFormat(undefined, { timeStyle: 'short' }).format(date);
    return today ? `Today ${time}` : new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' }).format(date);
  }
}
