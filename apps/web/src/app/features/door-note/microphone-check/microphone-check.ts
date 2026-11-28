import { ChangeDetectionStrategy, Component, DestroyRef, inject, model, signal } from '@angular/core';
import { NgIcon } from '@ng-icons/core';
import { HlmButton } from '@spartan-ng/helm/button';

/** Lets the student pick and test a microphone before the call. Audio never leaves the browser here. */
@Component({
  selector: 'app-microphone-check',
  imports: [HlmButton, NgIcon],
  templateUrl: './microphone-check.html',
  styleUrl: './microphone-check.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MicrophoneCheck {
  /** The chosen input device; empty means the browser default. */
  readonly deviceId = model('');
  protected readonly devices = signal<MediaDeviceInfo[]>([]);
  protected readonly level = signal(0);
  protected readonly Math = Math;
  protected readonly status = signal<'idle' | 'testing' | 'denied' | 'unsupported'>('idle');
  private stream: MediaStream | null = null;
  private context: AudioContext | null = null;
  private frame = 0;

  constructor() {
    inject(DestroyRef).onDestroy(() => this.stop());
  }

  protected async test(): Promise<void> {
    this.stop();
    if (!navigator.mediaDevices?.getUserMedia) {
      this.status.set('unsupported');
      return;
    }
    try {
      const deviceId = this.deviceId();
      this.stream = await navigator.mediaDevices.getUserMedia({
        audio: deviceId ? { deviceId: { exact: deviceId } } : true,
      });
      // Device labels are only readable once the page has microphone permission.
      const devices = await navigator.mediaDevices.enumerateDevices();
      this.devices.set(devices.filter((device) => device.kind === 'audioinput' && device.deviceId));
      this.listen(this.stream);
      this.status.set('testing');
    } catch {
      this.status.set('denied');
    }
  }

  protected choose(deviceId: string): void {
    this.deviceId.set(deviceId);
    if (this.status() === 'testing') void this.test();
  }

  protected stop(): void {
    cancelAnimationFrame(this.frame);
    for (const track of this.stream?.getTracks() ?? []) track.stop();
    this.stream = null;
    void this.context?.close();
    this.context = null;
    this.level.set(0);
    if (this.status() === 'testing') this.status.set('idle');
  }

  private listen(stream: MediaStream): void {
    this.context = new AudioContext();
    const analyser = this.context.createAnalyser();
    analyser.fftSize = 512;
    this.context.createMediaStreamSource(stream).connect(analyser);
    const samples = new Uint8Array(analyser.fftSize);
    const tick = () => {
      analyser.getByteTimeDomainData(samples);
      let peak = 0;
      for (const sample of samples) peak = Math.max(peak, Math.abs(sample - 128));
      this.level.set(Math.min(1, peak / 64));
      this.frame = requestAnimationFrame(tick);
    };
    tick();
  }
}
