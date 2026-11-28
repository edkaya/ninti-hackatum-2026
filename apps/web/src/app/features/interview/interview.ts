import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { RealtimeAvatar } from '../../core/avatar/realtime-avatar/realtime-avatar';
import { CurrentPatient } from '../../core/patient/current-patient';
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
  imports: [RealtimeAvatar],
  templateUrl: './interview.html',
  styleUrl: './interview.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Interview {
  protected readonly call = inject(RealtimeCall);
  protected readonly patient = inject(CurrentPatient).summary;
  protected readonly statusLabel = computed(() => statusLabels[this.call.status()]);
  protected readonly inCall = computed(() =>
    ['connecting', 'connected'].includes(this.call.status()),
  );

  protected start(avatar: RealtimeAvatar): void {
    if (avatar.switchingAvatar()) return;
    avatar.resumeAudio();
    void this.call.start(avatar.selectedAvatar());
  }
}
