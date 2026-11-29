import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import type { InterviewRecordSummary } from '@ninti/shared';
import { coverageAreas } from '../../../core/attempt/coverage-areas';
import { scoreTone } from '../../../core/attempt/score-tone';

const ringRadius = 52;

/** Across all interviews: how often the diagnosis was found, and which history areas get skipped. */
@Component({
  selector: 'app-insights',
  templateUrl: './insights.html',
  styleUrl: './insights.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Insights {
  readonly interviews = input.required<InterviewRecordSummary[]>();
  protected readonly circumference = 2 * Math.PI * ringRadius;
  protected readonly radius = ringRadius;

  /** Interviews where the diagnosis couldn't be assessed don't count either way. */
  protected readonly diagnosis = computed(() => {
    const assessed = this.interviews().filter((entry) => entry.diagnosis !== 'unavailable');
    const identified = assessed.filter((entry) => entry.diagnosis === 'identified').length;
    const considered = assessed.filter((entry) => entry.diagnosis === 'considered').length;
    const percent = assessed.length ? Math.round((identified / assessed.length) * 100) : 0;
    return { assessed: assessed.length, identified, considered, percent, tone: scoreTone(identified, assessed.length) };
  });

  protected readonly blindSpots = computed(() => {
    const interviews = this.interviews().filter((entry) => entry.coverage);
    const total = interviews.length;
    const areas = coverageAreas.map((area) => {
      const reached = interviews.filter((entry) => (entry.coverage[area.id] ?? 'notYet') !== 'notYet').length;
      const percent = total ? Math.round((reached / total) * 100) : 0;
      return { ...area, percent, tone: scoreTone(reached, total) };
    });
    const weakest = [...areas].sort((a, b) => a.percent - b.percent)[0];
    return { total, areas, weakest };
  });
}
