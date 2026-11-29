import { ChangeDetectionStrategy, Component, computed, inject, model, signal } from '@angular/core';
import type { StudentSignal } from '@ninti/shared';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { lucidePanelRightClose, lucidePanelRightOpen } from '@ng-icons/lucide';
import { coverageAreas, liveSignals, signalCopy } from '../../../core/attempt/coverage-areas';
import { RealtimeCall } from '../../../core/realtime/realtime-call';

/** The right-hand panel: live coverage of history areas and a log of communication moments in the student's words. */
@Component({
  selector: 'app-interview-panel',
  imports: [NgIcon],
  viewProviders: [provideIcons({ lucidePanelRightClose, lucidePanelRightOpen })],
  templateUrl: './interview-panel.html',
  styleUrl: './interview-panel.scss',
  host: { 'aria-label': 'Live coach', role: 'complementary', '[class.collapsed]': 'collapsed()' },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class InterviewPanel {
  /** Folded to a slim strip so the avatar and notes get the full width; the coach keeps tracking meanwhile. */
  readonly collapsed = model(false);
  protected readonly call = inject(RealtimeCall);
  protected readonly areas = coverageAreas;
  protected readonly stateLabel = { notYet: 'Not yet', asked: 'Asked', followedUp: 'Followed up' } as const;
  protected readonly coveredCount = computed(() => Object.values(this.call.coverage()).filter((state) => state !== 'notYet').length);
  protected readonly copy = signalCopy;
  protected readonly filter = signal<StudentSignal | null>(null);
  protected readonly tallyItems = computed(() => {
    const tally = this.call.tally();
    return liveSignals.map((signal) => ({ signal, count: tally[signal], label: signalCopy[signal].chip, watch: signalCopy[signal].watch }));
  });
  /** Newest first; a moment is one to watch if it showed judgement or jargon. */
  protected readonly moments = computed(() => {
    const filter = this.filter();
    return this.call.cues()
      .map((cue) => ({ ...cue, signals: cue.signals.filter((signal) => liveSignals.includes(signal)) }))
      .filter((cue) => cue.signals.length && (!filter || cue.signals.includes(filter)))
      .map((cue) => ({ ...cue, watch: cue.signals.some((signal) => signalCopy[signal].watch) }))
      .reverse();
  });
}
