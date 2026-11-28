import { HttpClient } from '@angular/common/http';
import { inject, Injectable, signal } from '@angular/core';
import type { CreatePersonalityRequest, PersonalityPreview, PersonalitySummary } from '@ninti/shared';
import { firstValueFrom } from 'rxjs';

/** Built-in and teacher-made personalities, from `/api/personalities`. Loaded once, updated on create and delete. */
@Injectable({ providedIn: 'root' })
export class Personalities {
  private readonly http = inject(HttpClient);
  private readonly items = signal<PersonalitySummary[]>([]);
  readonly list = this.items.asReadonly();

  constructor() {
    void this.reload();
  }

  async reload(): Promise<void> {
    try {
      this.items.set(await firstValueFrom(this.http.get<PersonalitySummary[]>('/api/personalities')));
    } catch {
      this.items.set([]);
    }
  }

  async create(request: CreatePersonalityRequest): Promise<PersonalitySummary> {
    const created = await firstValueFrom(this.http.post<PersonalitySummary>('/api/personalities', request));
    this.items.update((items) => [...items, created]);
    return created;
  }

  preview(request: Pick<CreatePersonalityRequest, 'traits' | 'speakingStyle'>): Promise<PersonalityPreview> {
    return firstValueFrom(this.http.post<PersonalityPreview>('/api/personalities/preview', request));
  }

  async delete(id: string): Promise<void> {
    await firstValueFrom(this.http.delete(`/api/personalities/${encodeURIComponent(id)}`));
    this.items.update((items) => items.filter((item) => item.id !== id));
  }
}
