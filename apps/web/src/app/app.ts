import { NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { Drawer } from 'primeng/drawer';
import { filter, map } from 'rxjs';
import { viewportMatches } from './core/layout/viewport-matches';

@Component({
  imports: [Drawer, NgTemplateOutlet, RouterLink, RouterLinkActive, RouterOutlet],
  selector: 'app-root',
  styleUrl: './app.scss',
  templateUrl: './app.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class App {
  private readonly router = inject(Router);
  protected readonly sections = ['Door note', 'Interview', 'Feedback'];
  protected readonly compact = viewportMatches('(max-width: 800px)');
  protected readonly desktopExpanded = signal(true);
  protected readonly drawerOpen = signal(false);
  protected readonly sidebarOpen = computed(() => this.compact() ? this.drawerOpen() : this.desktopExpanded());
  protected readonly phase = toSignal(this.router.events.pipe(
    filter((event) => event instanceof NavigationEnd),
    map(() => {
      const phase: unknown = this.router.routerState.snapshot.root.firstChild?.data['phase'];
      return typeof phase === 'number' ? phase : undefined;
    }),
  ));
  protected readonly breadcrumb = computed(() => {
    const phase = this.phase();
    return phase === undefined ? 'Cases' : this.sections[phase];
  });

  protected toggleSidebar(): void {
    if (this.compact()) this.drawerOpen.update((open) => !open);
    else this.desktopExpanded.update((open) => !open);
  }
}
