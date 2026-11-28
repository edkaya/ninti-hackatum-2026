import { HttpClient } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import type { PatientSummary } from '@ninti/shared';
import { ButtonModule } from 'primeng/button';
import { firstValueFrom } from 'rxjs';
import { avatarPortraitUrl } from '../../core/avatar/avatar-presets';
import { patientAgeLabel } from '../../core/patient/patient-age-label';
import { CreateCase } from './create-case/create-case';

@Component({
  selector: 'app-library',
  imports: [ButtonModule, CreateCase, RouterLink],
  templateUrl: './library.html',
  styleUrl: './library.scss',
  host: { '(document:click)': 'openMenu.set(null)' },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Library {
  private readonly http = inject(HttpClient);
  protected readonly cases = signal<PatientSummary[] | null>(null);
  protected readonly openMenu = signal<string | null>(null);
  protected readonly deleting = signal<string | null>(null);
  protected readonly deleteError = signal('');
  protected readonly failed = signal(false);
  protected readonly portraitUrl = avatarPortraitUrl;
  protected readonly ageLabel = patientAgeLabel;

  constructor() {
    void this.load();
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
