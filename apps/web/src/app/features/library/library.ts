import { HttpClient } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import type { PatientSummary } from '@ninti/shared';
import { firstValueFrom } from 'rxjs';

@Component({
  selector: 'app-library',
  imports: [RouterLink],
  templateUrl: './library.html',
  styleUrl: './library.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Library {
  private readonly http = inject(HttpClient);
  protected readonly cases = signal<PatientSummary[] | null>(null);
  protected readonly failed = signal(false);

  constructor() {
    void this.load();
  }

  protected cardAge(age: number): string {
    if (age === 0) return 'newborn';
    if (age < 1) return `${Math.round(age * 12)} mo`;
    return String(age);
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
