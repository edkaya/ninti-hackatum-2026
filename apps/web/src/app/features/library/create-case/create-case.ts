import { HttpClient } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, ElementRef, inject, output, signal, viewChild } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import type { AvatarName, CreateCaseRequest, PatientSummary } from '@ninti/shared';
import { HlmButton } from '@spartan-ng/helm/button';
import { HlmInput } from '@spartan-ng/helm/input';
import { HlmTextarea } from '@spartan-ng/helm/textarea';
import { firstValueFrom } from 'rxjs';
import { avatarOptions } from '../../../core/avatar/avatar-presets';
import { Personalities } from '../../../core/patient/personalities';

const nonBlank = Validators.pattern(/\S/);

@Component({
  selector: 'app-create-case',
  imports: [HlmButton, HlmInput, HlmTextarea, ReactiveFormsModule],
  templateUrl: './create-case.html',
  styleUrl: './create-case.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CreateCase {
  private readonly http = inject(HttpClient);
  private readonly forms = inject(FormBuilder);
  readonly created = output<PatientSummary>();
  protected readonly avatars = avatarOptions;
  protected readonly personalities = inject(Personalities).list;
  private readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>('editor');
  protected readonly saving = signal(false);
  protected readonly error = signal('');
  protected readonly form = this.forms.group({
    name: this.forms.nonNullable.control('', [
      Validators.required,
      nonBlank,
      Validators.maxLength(100),
    ]),
    age: this.forms.control<number | null>(null, [
      Validators.required,
      Validators.min(0),
      Validators.max(120),
      Validators.pattern(/^\d+$/),
    ]),
    sex: this.forms.nonNullable.control<CreateCaseRequest['sex'] | ''>('', Validators.required),
    reasonForVisit: this.forms.nonNullable.control('', [
      Validators.required,
      nonBlank,
      Validators.maxLength(150),
    ]),
    diagnosis: this.forms.nonNullable.control('', [
      Validators.required,
      nonBlank,
      Validators.maxLength(1000),
    ]),
    avatar: this.forms.nonNullable.control<AvatarName | ''>('', Validators.required),
    personalityId: this.forms.nonNullable.control('neutral'),
    symptoms: this.forms.array([this.symptom()]),
  });
  protected readonly symptoms = this.form.controls.symptoms;

  /** Opened from the library's "Build a patient" buttons. */
  open(): void {
    const dialog = this.dialog().nativeElement;
    this.form.reset();
    this.symptoms.clear();
    this.addSymptom();
    this.error.set('');
    dialog.showModal();
  }

  protected addSymptom(): void {
    if (this.symptoms.length < 20) this.symptoms.push(this.symptom());
  }

  protected removeSymptom(index: number): void {
    if (this.symptoms.length > 1) this.symptoms.removeAt(index);
  }

  protected preventClose(event: Event): void {
    if (this.saving()) event.preventDefault();
  }

  protected async submit(dialog: HTMLDialogElement): Promise<void> {
    if (this.saving()) return;
    this.error.set('');
    const { age, sex, avatar, symptoms, ...details } = this.form.getRawValue();
    if (this.form.invalid || age === null || !sex || !avatar) {
      this.form.markAllAsTouched();
      this.error.set('Complete every field and enter a whole age from 0 to 120.');
      return;
    }
    const payload: CreateCaseRequest = {
      ...details,
      age,
      sex,
      avatar,
      symptoms: symptoms.map(({ answer, questions }) => ({
        answer,
        triggers: questions
          .split(/\r?\n/)
          .map((line) => line.trim())
          .filter(Boolean),
      })),
    };
    if (
      payload.symptoms.some(
        ({ triggers }) => triggers.length > 10 || triggers.some((line) => line.length > 200),
      )
    ) {
      this.error.set(
        'Enter up to 10 questions per symptom, with at most 200 characters per question.',
      );
      return;
    }
    this.saving.set(true);
    try {
      const entry = await firstValueFrom(this.http.post<PatientSummary>('/api/cases', payload));
      dialog.close();
      this.created.emit(entry);
    } catch {
      this.error.set('The case could not be saved. Your entries are still here. Try again.');
    } finally {
      this.saving.set(false);
    }
  }

  private symptom() {
    return this.forms.nonNullable.group({
      answer: ['', [Validators.required, nonBlank, Validators.maxLength(500)]],
      questions: ['', [Validators.required, nonBlank]],
    });
  }
}
