import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import type { PersonalitySummary } from '@ninti/shared';
import { NgIcon } from '@ng-icons/core';
import { HlmBadge } from '@spartan-ng/helm/badge';
import { HlmButton } from '@spartan-ng/helm/button';
import { Personalities } from '../../core/patient/personalities';
import { speakingStyleOptions, traitScales } from '../../core/patient/personality-traits';
import { PersonalityEditor } from './personality-editor/personality-editor';

@Component({
  selector: 'app-personality-library',
  imports: [HlmBadge, HlmButton, NgIcon, PersonalityEditor],
  templateUrl: './personality-library.html',
  styleUrl: './personality-library.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PersonalityLibrary {
  private readonly personalities = inject(Personalities);
  protected readonly list = this.personalities.list;
  protected readonly customCount = computed(() => this.list().filter((item) => !item.builtIn).length);
  protected readonly scales = traitScales;
  protected readonly seed = signal<PersonalitySummary | null>(null);
  protected readonly deleting = signal<string | null>(null);
  protected readonly error = signal('');
  protected readonly levels = [0, 1, 2, 3];

  protected styleLabel(id: string): string {
    return speakingStyleOptions.find((style) => style.id === id)?.label ?? id;
  }

  protected readonly notice = signal('');

  /** Opens the editor as a modal, blank or starting from a card's traits. */
  protected openEditor(dialog: HTMLDialogElement, from: PersonalitySummary | null): void {
    this.notice.set('');
    // A new object each time, so the editor re-applies it: blank means start from Neutral.
    const start = from ?? this.list().find((personality) => personality.id === 'neutral');
    if (start) this.seed.set({ ...start });
    dialog.showModal();
  }

  protected saved(dialog: HTMLDialogElement, personality: PersonalitySummary): void {
    dialog.close();
    this.notice.set(`${personality.label} saved. Pick it on any door note or new case.`);
  }

  protected async remove(personality: PersonalitySummary): Promise<void> {
    if (this.deleting() || !window.confirm(`Delete the personality “${personality.label}”? Cases that use it fall back to Neutral.`)) return;
    this.deleting.set(personality.id);
    this.error.set('');
    try {
      await this.personalities.delete(personality.id);
    } catch {
      this.error.set(`Could not delete ${personality.label}. Try again.`);
    } finally {
      this.deleting.set(null);
    }
  }
}
