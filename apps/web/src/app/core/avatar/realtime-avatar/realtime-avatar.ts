import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  ElementRef,
  inject,
  input,
  viewChild,
} from '@angular/core';
import type { AvatarName } from '@ninti/shared';
import { avatarOptions } from '../avatar-presets';
import { AvatarViewer } from '../avatar-viewer';

@Component({
  selector: 'app-realtime-avatar',
  templateUrl: './realtime-avatar.html',
  styleUrl: './realtime-avatar.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [AvatarViewer],
})
export class RealtimeAvatar {
  readonly stream = input<MediaStream | null>(null);
  readonly allowSelection = input(true);
  readonly inCall = input(false);
  /** The case's avatar: selected once when the viewer is ready; the picker can still override it. */
  readonly preferred = input<AvatarName | undefined>(undefined);
  private preferredApplied = false;

  protected readonly viewer = inject(AvatarViewer);
  readonly selectedAvatar = this.viewer.selected.asReadonly();
  readonly switchingAvatar = computed(() => this.viewer.canSelect() && this.viewer.loading());
  protected readonly options = avatarOptions;
  private readonly container = viewChild.required<ElementRef<HTMLDivElement>>('container');

  constructor() {
    afterNextRender(() => void this.viewer.initialize(this.container().nativeElement, this.preferred()));
    effect(() => {
      const stream = this.stream();
      const ready = this.viewer.canSelect() && !this.viewer.loading();
      this.viewer.setStream(ready ? stream : null);
    });
    effect(() => {
      const preferred = this.preferred();
      if (!preferred || this.preferredApplied || !this.viewer.canSelect() || this.viewer.loading()) return;
      this.preferredApplied = true;
      void this.viewer.select(preferred);
    });
  }

  resumeAudio(): void {
    this.viewer.resumeAudio();
  }
}
