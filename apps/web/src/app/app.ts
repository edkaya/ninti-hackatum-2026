import { NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { NgIcon } from '@ng-icons/core';
import { HlmButton } from '@spartan-ng/helm/button';
import { HlmSheetImports } from '@spartan-ng/helm/sheet';
import { filter, map } from 'rxjs';
import { ThemeService } from './core/layout/theme';
import { viewportMatches } from './core/layout/viewport-matches';

interface RouteInfo {
  fullScreen: boolean;
  phase: number | undefined;
  crumb: string | null;
  caseId: string | null;
}

@Component({
  imports: [HlmButton, HlmSheetImports, NgIcon, NgTemplateOutlet, RouterLink, RouterLinkActive, RouterOutlet],
  selector: 'app-root',
  styleUrl: './app.scss',
  templateUrl: './app.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class App {
  private readonly router = inject(Router);
  protected readonly theme = inject(ThemeService);
  protected readonly sections = ['Door note', 'Interview', 'Feedback'];
  protected readonly compact = viewportMatches('(max-width: 800px)');
  /** The student's own choice for the desktop sidebar; kept in memory only. */
  private readonly userCollapsed = signal(false);
  protected readonly drawerOpen = signal(false);
  private readonly route = toSignal(this.router.events.pipe(
    filter((event) => event instanceof NavigationEnd),
    map((): RouteInfo => {
      const child = this.router.routerState.snapshot.root.firstChild;
      const phase: unknown = child?.data['phase'];
      const crumb: unknown = child?.data['crumb'];
      return {
        fullScreen: child?.data['fullScreen'] === true,
        phase: typeof phase === 'number' ? phase : undefined,
        crumb: typeof crumb === 'string' ? crumb : null,
        caseId: child?.paramMap.get('caseId') ?? null,
      };
    }),
  ), { initialValue: { fullScreen: false, phase: undefined, crumb: null, caseId: null } satisfies RouteInfo });
  protected readonly fullScreen = computed(() => this.route().fullScreen);
  protected readonly phase = computed(() => this.route().phase);
  /** The interview is a focus mode: the sidebar shrinks to its icon rail there, whatever the student chose elsewhere. */
  private readonly focusOverride = signal<boolean | null>(null);
  protected readonly collapsed = computed(() => this.focusOverride() ?? (this.phase() === 1 || this.userCollapsed()));
  protected readonly sidebarOpen = computed(() => this.compact() ? this.drawerOpen() : !this.collapsed());
  protected readonly breadcrumb = computed(() => {
    const { phase, crumb } = this.route();
    return crumb ?? (phase === undefined ? 'Cases' : this.sections[phase]);
  });
  protected readonly back = computed(() => {
    const { phase, caseId } = this.route();
    if (phase === 1) return { label: 'door note', link: caseId === null ? ['/consultation'] : ['/consultation', caseId] };
    if (phase !== undefined) return { label: 'cases', link: ['/cases'] };
    return null;
  });

  constructor() {
    this.router.events.pipe(filter((event) => event instanceof NavigationEnd)).subscribe(() => this.focusOverride.set(null));
  }

  protected toggleSidebar(): void {
    if (this.compact()) {
      this.drawerOpen.update((open) => !open);
    } else if (this.phase() === 1) {
      this.focusOverride.set(!this.collapsed());
    } else {
      this.userCollapsed.update((collapsed) => !collapsed);
    }
  }
}
