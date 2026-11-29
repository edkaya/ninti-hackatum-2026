import { HttpClient } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, ElementRef, inject, output, signal, viewChild } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, type ValidatorFn, Validators } from '@angular/forms';
import type { AvatarName, CaseHistory, CreateCaseRequest, PatientSummary } from '@ninti/shared';
import { HlmButton } from '@spartan-ng/helm/button';
import { HlmInput } from '@spartan-ng/helm/input';
import { HlmTextarea } from '@spartan-ng/helm/textarea';
import { firstValueFrom } from 'rxjs';
import { avatarOptions } from '../../../core/avatar/avatar-presets';
import { Personalities } from '../../../core/patient/personalities';

const nonBlank = Validators.pattern(/\S/);

/** The overview, in three tabs so the dialog stays short: the complaint, the medical background, the person's life. */
const historyGroups: { id: 'story' | 'background' | 'life'; label: string; keys: (keyof CaseHistory)[] }[] = [
  { id: 'story', label: 'Story', keys: ['presentingComplaint', 'otherSymptoms', 'doesNotHave'] },
  { id: 'background', label: 'Background', keys: ['pastMedicalHistory', 'medications', 'allergies'] },
  { id: 'life', label: 'Life', keys: ['socialHistory', 'familyHistory', 'patientView'] },
];

const historyFields: { key: keyof CaseHistory; label: string; placeholder: string; required?: true }[] = [
  { key: 'presentingComplaint', label: 'Presenting complaint (required)', placeholder: 'Started a week ago, worse at night, better with honey tea.', required: true },
  { key: 'otherSymptoms', label: 'Other symptoms', placeholder: 'Feels tired; mild headache in the mornings.' },
  { key: 'pastMedicalHistory', label: 'Past medical history', placeholder: 'Asthma as a child; appendix removed at 20.' },
  { key: 'medications', label: 'Medication', placeholder: 'Blood pressure tablets, often forgets them.' },
  { key: 'allergies', label: 'Allergies', placeholder: 'Penicillin (rash).' },
  { key: 'socialHistory', label: 'Social history', placeholder: 'Smokes 10 a day for 20 years; teacher; lives with partner.' },
  { key: 'familyHistory', label: 'Family history', placeholder: 'Father had a heart attack at 60.' },
  { key: 'doesNotHave', label: 'Does not have', placeholder: 'No fever, no weight loss, no blood in sputum.' },
  { key: 'patientView', label: 'Patient’s own view', placeholder: 'Thinks it is just a cold; worried about missing work.' },
];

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
    history: this.forms.nonNullable.group(
      Object.fromEntries(historyFields.map(({ key, required }) => [key, ['', required ? [Validators.required, nonBlank] : []]])) as Record<keyof CaseHistory, [string, ValidatorFn[]]>,
    ),
  });
  protected readonly historyFields = historyFields;
  protected readonly historyGroups = historyGroups;
  protected readonly tab = signal<(typeof historyGroups)[number]['id']>('story');

  protected fieldsOf(keys: (keyof CaseHistory)[]) {
    return keys.map((key) => historyFields.find((field) => field.key === key)!);
  }

  protected filled(keys: (keyof CaseHistory)[]): number {
    const history = this.form.controls.history.getRawValue() as Record<string, string>;
    return keys.filter((key) => history[key]?.trim()).length;
  }

  /** Opened from the library's "Build a patient" buttons. */
  open(): void {
    const dialog = this.dialog().nativeElement;
    this.form.reset();
    this.tab.set('story');
    this.error.set('');
    dialog.showModal();
  }

  protected preventClose(event: Event): void {
    if (this.saving()) event.preventDefault();
  }

  protected async submit(dialog: HTMLDialogElement): Promise<void> {
    if (this.saving()) return;
    this.error.set('');
    const { age, sex, avatar, history, ...details } = this.form.getRawValue();
    if (this.form.invalid || age === null || !sex || !avatar) {
      this.form.markAllAsTouched();
      if (this.form.controls.history.invalid) this.tab.set('story');
      this.error.set('Fill in the patient, the reason for visit, the diagnosis and the presenting complaint, with a whole age from 0 to 120.');
      return;
    }
    const filled = Object.fromEntries(Object.entries(history).map(([key, value]) => [key, value.trim()]).filter(([, value]) => value)) as unknown as CaseHistory;
    const payload: CreateCaseRequest = { ...details, age, sex, avatar, history: filled };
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

}
