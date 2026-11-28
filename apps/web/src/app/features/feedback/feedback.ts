import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { NgIcon } from '@ng-icons/core';
import { HlmButton } from '@spartan-ng/helm/button';
import { InterviewAttempt } from '../../core/attempt/interview-attempt';
import { Personalities } from '../../core/patient/personalities';
import { interviewTopics } from '../../core/attempt/interview-topics';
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
      covered: interviewTopics.filter(({ id }) => attempt.topics.includes(id)),
      followUps: interviewTopics.filter(({ id }) => !attempt.topics.includes(id)).slice(0, 3),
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

  protected readonly total = interviewTopics.length;
  protected readonly portraitUrl = avatarPortraitUrl;
  /** Same case, different behaviour: the quickest way to see that personality changes the patient, not the facts. */
  protected readonly otherPersonalities = computed(() => {
    const played = this.attempts.attempt()?.personality.id;
    return this.personalities().filter(({ id }) => id !== played);
  });
  private readonly personalities = inject(Personalities).list;

  protected retryLink(caseId: string | null): string[] {
    return caseId === null ? ['/consultation'] : ['/consultation', caseId];
  }
}
