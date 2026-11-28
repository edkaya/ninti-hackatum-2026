import { Injectable, signal } from '@angular/core';
import type { AvatarName, InterviewFeedback, PatientSummary, PersonalitySummary } from '@ninti/shared';
import type { InterviewTopicId } from './interview-topics';

interface Attempt {
  patient: PatientSummary;
  caseId: string | null;
  avatar: AvatarName;
  personality: PersonalitySummary;
  /** Chosen on the door note; undefined uses the browser default. */
  microphoneId?: string;
  notes: string;
  topics: readonly InterviewTopicId[];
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
    this.current.set({ patient, caseId, ...choice, notes: '', topics: [], startedAt: null, finishedAt: null });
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

  markTopic(topic: InterviewTopicId, explored: boolean): void {
    const current = this.current();
    if (!current || current.finishedAt !== null || current.topics.includes(topic) === explored) return;
    const topics = explored ? [...current.topics, topic] : current.topics.filter((item) => item !== topic);
    this.current.set({ ...current, topics });
  }

  finish(): Attempt | undefined {
    const current = this.current();
    if (!current || current.startedAt === null || current.finishedAt !== null) return;
    const completed = { ...current, finishedAt: Date.now() };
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
