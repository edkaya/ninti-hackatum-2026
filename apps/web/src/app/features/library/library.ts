import { HttpClient } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import type { CaseSummary } from '@ninti/shared';
import { firstValueFrom } from 'rxjs';
import { CaseCard } from './case-card/case-card';

@Component({
  selector: 'app-library',
  imports: [CaseCard],
  templateUrl: './library.html',
  styleUrl: './library.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Library {
  private readonly http = inject(HttpClient);
  protected readonly cases = signal<CaseSummary[]>([]);
  protected readonly loading = signal(true);
  protected readonly catalogError = signal(false);

  constructor() {
    void this.loadCases();
  }

  protected async loadCases(): Promise<void> {
    this.loading.set(true);
    this.catalogError.set(false);
    try {
      this.cases.set(await firstValueFrom(this.http.get<CaseSummary[]>('/api/cases')));
    } catch {
      this.catalogError.set(true);
    } finally {
      this.loading.set(false);
    }
  }
}
