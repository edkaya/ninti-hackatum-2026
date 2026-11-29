import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { NgIcon, provideIcons } from '@ng-icons/core';
import {
  lucideArrowDown, lucideArrowRight, lucideAudioLines, lucideBrain, lucideClipboardCheck, lucideDatabase, lucideFileText,
  lucideHistory, lucideLock, lucideMic, lucideRoute, lucideShieldCheck, lucideSmile,
} from '@ng-icons/lucide';

/** One pitch slide: the core components, in the app, so the demo never leaves it. */
@Component({
  selector: 'app-core-overview',
  imports: [NgIcon, RouterLink],
  viewProviders: [provideIcons({
    lucideArrowDown, lucideArrowRight, lucideAudioLines, lucideBrain, lucideClipboardCheck, lucideDatabase, lucideFileText,
    lucideHistory, lucideLock, lucideMic, lucideRoute, lucideShieldCheck, lucideSmile,
  })],
  templateUrl: './core-overview.html',
  styleUrl: './core-overview.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CoreOverview {}
