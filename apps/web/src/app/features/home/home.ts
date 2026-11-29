import { HttpClient } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { NgIcon } from '@ng-icons/core';
import type { InterviewRecordSummary, PatientSummary } from '@ninti/shared';
import { catchError, of } from 'rxjs';
import { Personalities } from '../../core/patient/personalities';
import { Insights } from './insights/insights';
import { ProgressStrip } from './progress-strip/progress-strip';

function greetingFor(now: Date): string {
  const hour = now.getHours();
  return hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';
}

const weekMs = 7 * 24 * 60 * 60 * 1000;

/** The app's start: practice at a glance, then the three areas. */
@Component({
  selector: 'app-home',
  imports: [Insights, NgIcon, ProgressStrip, RouterLink],
  templateUrl: './home.html',
  styleUrl: './home.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Home {
  private readonly http = inject(HttpClient);
  private readonly personalities = inject(Personalities).list;
  protected readonly greeting = greetingFor(new Date());
  protected readonly cases = toSignal(this.http.get<PatientSummary[]>('/api/cases').pipe(catchError(() => of([]))), { initialValue: [] });
  protected readonly interviews = toSignal(
    this.http.get<InterviewRecordSummary[]>('/api/interviews').pipe(catchError(() => of([]))),
    { initialValue: [] },
  );

  protected readonly metrics = computed(() => {
    const since = Date.now() - weekMs;
    const thisWeek = this.interviews().filter((entry) => Date.parse(entry.finishedAt) >= since);
    const seconds = thisWeek.reduce((sum, entry) => sum + Math.max(0, Date.parse(entry.finishedAt) - Date.parse(entry.startedAt)) / 1000, 0);
    return { interviews: thisWeek.length, minutes: Math.round(seconds / 60) };
  });

  protected readonly areas = computed(() => {
    const custom = this.personalities().filter((personality) => !personality.builtIn).length;
    const count = this.interviews().length;
    return [
      {
        link: '/cases', icon: 'lucideFolder', title: 'Cases',
        text: 'Pick a patient, build your own, or walk in blind.',
        metric: `${this.cases().length} patients`,
      },
      {
        link: '/personalities', icon: 'lucideUsers', title: 'Personalities',
        text: 'Play any case anxious, downplaying, irritable, or your own.',
        metric: `${this.personalities().length} personalities${custom ? ` · ${custom} custom` : ''}`,
      },
      {
        link: '/history', icon: 'lucideHistory', title: 'History',
        text: 'Every interview with its feedback and transcript.',
        metric: `${count} ${count === 1 ? 'interview' : 'interviews'}`,
      },
    ];
  });
}
