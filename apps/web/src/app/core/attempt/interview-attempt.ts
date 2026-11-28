import { Injectable, signal } from '@angular/core';
import type { AvatarName, CoverageAreaId, CoverageState, CueEvent, InterviewFeedback, PatientSummary, PersonalitySummary, StudentSignal } from '@ninti/shared';
import { noCoverage, noTally } from './coverage-areas';

interface Attempt {
  patient: PatientSummary;
  caseId: string | null;
  avatar: AvatarName;
  personality: PersonalitySummary;
  /** Chosen on the door note; undefined uses the browser default. */
  microphoneId?: string;
  notes: string;
  coverage: Record<CoverageAreaId, CoverageState>;
  communication: Record<StudentSignal, number>;
  moments: CueEvent[];
  startedAt: number | null;
  finishedAt: number | null;
  feedback?: InterviewFeedback | null;
}

@Injectable({ providedIn: 'root' })
export class InterviewAttempt {
  private readonly current = signal<Attempt | null>(null);
  readonly attempt = this.current.asReadonly();

  prepare(
    patient: PatientSummary,
    caseId: string | null,
    choice: { avatar: AvatarName; personality: PersonalitySummary; microphoneId?: string },
  ): void {
    this.current.set({ patient, caseId, ...choice, notes: '', coverage: noCoverage, communication: noTally, moments: [], startedAt: null, finishedAt: null });
  }

  start(): void {
    const current = this.current();
    if (!current || current.startedAt !== null) return;
    this.current.set({ ...current, startedAt: Date.now() });
  }

  setNotes(notes: string): void {
    const current = this.current();
    if (current && current.finishedAt === null) this.current.set({ ...current, notes });
  }

  finish(result: { coverage: Record<CoverageAreaId, CoverageState>; communication: Record<StudentSignal, number>; moments: CueEvent[] }): Attempt | undefined {
    const current = this.current();
    if (!current || current.startedAt === null || current.finishedAt !== null) return;
    const completed = { ...current, ...result, finishedAt: Date.now() };
    this.current.set(completed);
    return completed;
  }

  setFeedback(attempt: Attempt, feedback: InterviewFeedback | null): void {
    if (this.current() === attempt) this.current.set({ ...attempt, feedback });
  }

  abandon(): void {
    const current = this.current();
    if (current?.finishedAt === null) this.current.set(null);
  }
}
