import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  effect,
  ElementRef,
  inject,
  input,
  viewChild,
} from '@angular/core';
import type { AvatarName, Mood } from '@ninti/shared';
import { NgIcon } from '@ng-icons/core';
import { avatarPortraitUrl } from '../avatar-presets';
import { AvatarViewer } from '../avatar-viewer';

@Component({
  selector: 'app-realtime-avatar',
  imports: [NgIcon],
  templateUrl: './realtime-avatar.html',
  styleUrl: './realtime-avatar.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [AvatarViewer],
})
export class RealtimeAvatar {
  readonly stream = input<MediaStream | null>(null);
  readonly preset = input.required<AvatarName>();
  readonly mood = input<Mood | null>(null);
  protected readonly portraitUrl = avatarPortraitUrl;
  protected readonly viewer = inject(AvatarViewer);
  private readonly container = viewChild.required<ElementRef<HTMLDivElement>>('container');

  constructor() {
    afterNextRender(() => {
      void this.viewer.initialize(this.container().nativeElement, this.preset());
    });
    effect(() => {
      const stream = this.stream();
      this.viewer.setStream(this.viewer.ready() ? stream : null);
    });
    effect(() => {
      const mood = this.mood();
      if (this.viewer.ready() && mood) this.viewer.setMood(mood);
    });
  }

  resumeAudio(): void {
    this.viewer.resumeAudio();
  }
}
