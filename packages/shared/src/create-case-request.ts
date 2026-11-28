import type { AvatarName } from './avatar-name.js';
import type { CaseHistory } from './case-history.js';
import type { PersonalityId } from './personality.js';

export interface CreateCaseRequest {
  name: string;
  age: number;
  sex: 'female' | 'male';
  reasonForVisit: string;
  /** Hidden from the student; the planner keeps it out of the patient's words. */
  diagnosis: string;
  avatar: AvatarName;
  /** Default behaviour on the door note; the student can change it. Defaults to neutral. */
  personalityId?: PersonalityId;
  history: CaseHistory;
}
