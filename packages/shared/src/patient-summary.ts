import type { AvatarName } from './avatar-name.js';
import type { DoorNote } from './case-sheet.js';

/** What the browser may know about the patient before and during the interview: never case facts. */
export interface PatientSummary {
  caseId: string;
  personaId: string;
  doorNote: DoorNote;
  avatar?: AvatarName;
  speaker?: 'mother';
}
