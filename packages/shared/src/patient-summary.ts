import type { AvatarName } from './avatar-name.js';
import type { DoorNote } from './case-sheet.js';
import type { PersonalityId } from './personality.js';

/** What the browser may know about a case before and during the interview: never case facts. */
export interface PatientSummary {
  caseId: string;
  doorNote: DoorNote;
  speaker?: 'mother';
  defaults: { personalityId: PersonalityId; avatar: AvatarName };
  /** Avatars that fit the case's age and sex, best fit first. */
  compatibleAvatars: AvatarName[];
  // Optional presentation fields for the library and door note. No case sets them yet (TODO(data)).
  /** Clinical setting family, e.g. "General practice". Must never hint at the diagnosis. */
  specialty?: string;
  difficulty?: 1 | 2 | 3;
  /** A line the patient might open with, shown on the case card. */
  quote?: string;
  estimatedMinutes?: number;
  /** The student's task, e.g. "Take a focused history." */
  task?: string;
  timeLimitMinutes?: number;
}
