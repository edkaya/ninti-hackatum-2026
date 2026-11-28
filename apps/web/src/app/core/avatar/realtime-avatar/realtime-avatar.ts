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
  readonly fixedAvatar = input<AvatarName>();
  readonly inCall = input(false);

  protected readonly viewer = inject(AvatarViewer);
  readonly selectedAvatar = this.viewer.selected.asReadonly();
  readonly switchingAvatar = computed(() => this.viewer.canSelect() && this.viewer.loading());
  protected readonly options = avatarOptions;
  private readonly container = viewChild.required<ElementRef<HTMLDivElement>>('container');

  constructor() {
    afterNextRender(
      () => void this.viewer.initialize(this.container().nativeElement, this.fixedAvatar()),
    );
    effect(() => {
      const stream = this.stream();
      const ready = this.viewer.canSelect() && !this.viewer.loading();
      this.viewer.setStream(ready ? stream : null);
    });
  }

  resumeAudio(): void {
    this.viewer.resumeAudio();
  }
}
