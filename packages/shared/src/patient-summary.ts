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
}
