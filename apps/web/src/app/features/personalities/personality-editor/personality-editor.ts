import { ChangeDetectionStrategy, Component, DestroyRef, effect, inject, input, output, signal, untracked } from '@angular/core';
import type { PersonalitySummary, PersonalityTraits, SpeakingStyle } from '@ninti/shared';
import { NgIcon } from '@ng-icons/core';
import { HlmButton } from '@spartan-ng/helm/button';
import { HlmInput } from '@spartan-ng/helm/input';
import { Personalities } from '../../../core/patient/personalities';
import { speakingStyleOptions, traitScales } from '../../../core/patient/personality-traits';

const neutralTraits: PersonalityTraits = { anxiety: 1, talkativeness: 2, openness: 3, trustAtStart: 3, healthLiteracy: 2, humour: 1 };

/** Sliders → a saved custom personality, with a live preview of what the patient will be told. */
@Component({
  selector: 'app-personality-editor',
  imports: [HlmButton, HlmInput, NgIcon],
  templateUrl: './personality-editor.html',
  styleUrl: './personality-editor.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PersonalityEditor {
  private readonly personalities = inject(Personalities);
  /** A personality to copy the traits from (set by "Start from this" on a card). */
  readonly seed = input<PersonalitySummary | null>(null);
  /** Emitted after a successful save, and when the user cancels; the modal closes on both. */
  readonly saved = output<PersonalitySummary>();
  readonly cancelled = output<void>();
  protected readonly options = this.personalities.list;
  protected readonly scales = traitScales;
  protected readonly styles = speakingStyleOptions;
  protected readonly label = signal('');
  protected readonly description = signal('');
  protected readonly startFrom = signal('neutral');
  protected readonly traits = signal<PersonalityTraits>(neutralTraits);
  protected readonly speakingStyle = signal<SpeakingStyle>('plain');
  protected readonly preview = signal<string[]>([]);
  protected readonly saving = signal(false);
  protected readonly message = signal<{ kind: 'error' | 'saved'; text: string } | null>(null);

  constructor() {
    effect(() => {
      const seed = this.seed();
      if (seed) untracked(() => this.applyPreset(seed));
    });
    let timer: ReturnType<typeof setTimeout> | undefined;
    effect(() => {
      const request = { traits: this.traits(), speakingStyle: this.speakingStyle() };
      clearTimeout(timer);
      timer = setTimeout(() => {
        this.personalities.preview(request).then(
          ({ lines }) => this.preview.set(lines),
          () => this.preview.set([]),
        );
      }, 150);
    });
    inject(DestroyRef).onDestroy(() => clearTimeout(timer));
  }

  protected chooseStart(id: string): void {
    const preset = this.options().find((option) => option.id === id);
    if (preset) this.applyPreset(preset);
  }

  protected setTrait(key: keyof PersonalityTraits, value: string): void {
    this.traits.update((traits) => ({ ...traits, [key]: Number(value) }));
  }

  protected async save(): Promise<void> {
    if (this.saving()) return;
    const label = this.label().trim();
    if (!label) {
      this.message.set({ kind: 'error', text: 'Give the personality a name.' });
      return;
    }
    this.saving.set(true);
    this.message.set(null);
    try {
      const created = await this.personalities.create({
        label,
        description: this.description().trim() || undefined,
        traits: this.traits(),
        speakingStyle: this.speakingStyle(),
      });
      this.label.set('');
      this.description.set('');
      this.saved.emit(created);
    } catch {
      this.message.set({ kind: 'error', text: 'The personality could not be saved. Try again.' });
    } finally {
      this.saving.set(false);
    }
  }

  private applyPreset(preset: PersonalitySummary): void {
    this.startFrom.set(preset.id);
    this.traits.set({ ...preset.traits });
    this.speakingStyle.set(preset.speakingStyle);
  }
}
