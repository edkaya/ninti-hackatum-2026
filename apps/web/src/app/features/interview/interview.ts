import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { type CallStatus, RealtimeCall } from '../../core/realtime/realtime-call';

const statusLabels: Record<CallStatus, string> = {
  idle: 'The patient is waiting outside.',
  connecting: 'Entering the room…',
  connected: 'In consultation. Speak normally.',
  ended: 'Consultation ended.',
  error: 'The call could not be connected.',
};

@Component({
  selector: 'app-interview',
  templateUrl: './interview.html',
  styleUrl: './interview.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Interview {
  protected readonly call = inject(RealtimeCall);
  protected readonly statusLabel = computed(() => statusLabels[this.call.status()]);
  protected readonly inCall = computed(() => ['connecting', 'connected'].includes(this.call.status()));
}
