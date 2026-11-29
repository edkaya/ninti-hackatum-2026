import { HttpClient } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { NgIcon } from '@ng-icons/core';
import type { InterviewRecordSummary } from '@ninti/shared';
import { catchError, map, of, startWith } from 'rxjs';
import { avatarPortraitUrl } from '../../core/avatar/avatar-presets';
import { scoreTone } from '../../core/attempt/score-tone';

type HistoryState = { status: 'loading' | 'error' } | { status: 'ready'; interviews: InterviewRecordSummary[] };

@Component({
  selector: 'app-history',
  imports: [NgIcon, RouterLink],
  templateUrl: './history.html',
  styleUrl: './history.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class History {
  protected readonly state = toSignal(
    inject(HttpClient).get<InterviewRecordSummary[]>('/api/interviews').pipe(
      map((interviews): HistoryState => ({ status: 'ready', interviews })),
      catchError(() => of<HistoryState>({ status: 'error' })),
      startWith<HistoryState>({ status: 'loading' }),
    ),
    { initialValue: { status: 'loading' } satisfies HistoryState },
  );

  protected readonly portraitUrl = avatarPortraitUrl;
  protected readonly tone = scoreTone;
  protected readonly diagnosisLabels: Record<InterviewRecordSummary['diagnosis'], string> = {
    identified: 'Diagnosis identified',
    considered: 'Diagnosis considered',
    incorrect: 'Different diagnosis',
    'not-stated': 'No diagnosis stated',
    unavailable: 'Diagnosis not assessed',
  };

  protected date(iso: string): string {
    return new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(iso));
  }

  protected duration({ startedAt, finishedAt }: InterviewRecordSummary): string {
    const seconds = Math.max(0, Math.round((Date.parse(finishedAt) - Date.parse(startedAt)) / 1000));
    return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
  }
}
