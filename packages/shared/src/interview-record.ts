import type { AvatarName } from './avatar-name.js';
import type { CoverageAreaId, CoverageState } from './coverage-event.js';
import type { CueEvent } from './cue-event.js';
import type { InterviewFeedback } from './interview-feedback.js';
import type { PatientSummary } from './patient-summary.js';
import type { PersonalityId } from './personality.js';
import type { StudentSignal } from './student-signal.js';

/** One finished interview as stored: who was seen, how it went, the feedback and the transcript (in `feedback`). */
export interface InterviewRecord {
  id: string;
  caseId: string;
  /** The door note as it was at the time, so history survives a deleted or edited case. */
  patient: PatientSummary;
  avatar: AvatarName;
  personality: { id: PersonalityId; label: string };
  startedAt: string;
  finishedAt: string;
  notes: string;
  coverage: Record<CoverageAreaId, CoverageState>;
  communication: Record<StudentSignal, number>;
  moments: CueEvent[];
  feedback: InterviewFeedback;
}

/** A card in the interview history. */
export interface InterviewRecordSummary {
  id: string;
  caseId: string;
  patientName: string;
  reasonForVisit: string;
  avatar: AvatarName;
  personalityLabel: string;
  startedAt: string;
  finishedAt: string;
  factsRevealed: number;
  factsTotal: number;
  weightedPercent: number | null;
  diagnosis: InterviewFeedback['diagnosis']['outcome'];
  /** Which history areas the student reached, for blind spots across interviews. */
  coverage: Record<CoverageAreaId, CoverageState>;
}
