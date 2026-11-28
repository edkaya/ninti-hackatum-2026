import { HttpClient } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import type { PatientSummary } from '@ninti/shared';
import { NgIcon } from '@ng-icons/core';
import { HlmBadge } from '@spartan-ng/helm/badge';
import { HlmButton } from '@spartan-ng/helm/button';
import { HlmCard } from '@spartan-ng/helm/card';
import { HlmInput } from '@spartan-ng/helm/input';
import { firstValueFrom } from 'rxjs';
import { avatarPortraitUrl } from '../../core/avatar/avatar-presets';
import { patientAgeLabel } from '../../core/patient/patient-age-label';
import { Personalities } from '../../core/patient/personalities';
import { CreateCase } from './create-case/create-case';

const ageGroups = [
  { id: 'all', label: 'All ages', fits: () => true },
  { id: 'child', label: 'Children', fits: (age: number) => age < 18 },
  { id: 'adult', label: 'Adults 18–64', fits: (age: number) => age >= 18 && age < 65 },
  { id: 'older', label: 'Older adults 65+', fits: (age: number) => age >= 65 },
] as const;
function greetingFor(now: Date): string {
  const hour = now.getHours();
  return hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';
}

const difficultyLabels = { 1: 'Foundation', 2: 'Intermediate', 3: 'Advanced' } as const;

@Component({
  selector: 'app-library',
  imports: [CreateCase, HlmBadge, HlmButton, HlmCard, HlmInput, NgIcon, RouterLink],
  templateUrl: './library.html',
  styleUrl: './library.scss',
  host: { '(document:click)': 'openMenu.set(null)' },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Library {
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);
  private readonly personalities = inject(Personalities).list;
  protected readonly greeting = greetingFor(new Date());
  protected readonly cases = signal<PatientSummary[] | null>(null);
  protected readonly openMenu = signal<string | null>(null);
  protected readonly deleting = signal<string | null>(null);
  protected readonly deleteError = signal('');
  protected readonly failed = signal(false);
  protected readonly ageLabel = patientAgeLabel;
  protected readonly portraitUrl = avatarPortraitUrl;
  protected readonly ageGroups = ageGroups;
  protected readonly query = signal('');
  protected readonly ageGroup = signal<(typeof ageGroups)[number]['id']>('all');
  protected readonly difficulty = signal('');
  protected readonly specialty = signal('');
  // Filters for optional fields appear only once cases carry them (TODO(data): no case sets specialty or difficulty yet).
  protected readonly difficulties = computed(() =>
    [...new Set((this.cases() ?? []).flatMap((entry) => entry.difficulty ?? []))].sort(),
  );
  protected readonly specialties = computed(() =>
    [...new Set((this.cases() ?? []).flatMap((entry) => entry.specialty ?? []))].sort(),
  );
  protected readonly visibleCases = computed(() => {
    const query = this.query().trim().toLowerCase();
    const group = ageGroups.find(({ id }) => id === this.ageGroup()) ?? ageGroups[0];
    return (this.cases() ?? []).filter((entry) =>
      group.fits(entry.doorNote.age) &&
      (!this.difficulty() || String(entry.difficulty) === this.difficulty()) &&
      (!this.specialty() || entry.specialty === this.specialty()) &&
      (!query || `${entry.doorNote.name} ${entry.doorNote.reasonForVisit}`.toLowerCase().includes(query)),
    );
  });
  protected readonly countLabel = computed(() => {
    const total = this.cases()?.length ?? 0;
    const shown = this.visibleCases().length;
    const noun = total === 1 ? 'case' : 'cases';
    return shown === total ? `${total} ${noun}` : `${shown} of ${total} ${noun}`;
  });

  constructor() {
    void this.load();
  }

  protected difficultyLabel(level: number | string): string {
    return difficultyLabels[Number(level) as keyof typeof difficultyLabels] ?? String(level);
  }

  protected personalityLabel(id: string): string {
    return this.personalities().find((personality) => personality.id === id)?.label ?? 'Neutral';
  }

  protected walkInBlind(): void {
    const cases = this.cases();
    if (!cases?.length) return;
    const pick = cases[Math.floor(Math.random() * cases.length)];
    void this.router.navigate(['/consultation', pick.caseId]);
  }

  protected clearFilters(): void {
    this.query.set('');
    this.ageGroup.set('all');
    this.difficulty.set('');
    this.specialty.set('');
  }

  protected addCase(entry: PatientSummary): void {
    this.cases.update((cases) => [...(cases ?? []), entry]);
  }

  protected toggleMenu(caseId: string): void {
    this.openMenu.update((open) => (open === caseId ? null : caseId));
  }

  protected closeMenu(button: HTMLButtonElement): void {
    this.openMenu.set(null);
    button.focus();
  }

  protected async deleteCase(entry: PatientSummary, settings: HTMLButtonElement): Promise<void> {
    if (this.deleting()) return;
    this.closeMenu(settings);
    this.deleteError.set('');
    if (!window.confirm(`Delete the case for ${entry.doorNote.name}?`)) return;

    this.deleting.set(entry.caseId);
    try {
      await firstValueFrom(this.http.delete(`/api/cases/${encodeURIComponent(entry.caseId)}`));
      this.cases.update((cases) => cases?.filter((item) => item.caseId !== entry.caseId) ?? null);
    } catch {
      this.deleteError.set(`Could not delete the case for ${entry.doorNote.name}. Try again.`);
    } finally {
      this.deleting.set(null);
    }
  }

  protected async load(): Promise<void> {
    this.failed.set(false);
    try {
      this.cases.set(await firstValueFrom(this.http.get<PatientSummary[]>('/api/cases')));
    } catch {
      this.failed.set(true);
    }
  }
}
