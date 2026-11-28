import type { AvatarName } from './avatar-name.js';

export interface CaseDoorNote {
  id: string;
  version: number;
  status: 'draft';
  age: { value: number; unit: 'years' | 'months' | 'weeks' | 'days' } | null;
  sex: 'female' | 'male' | null;
  reasonForVisit: string | null;
  speaker: 'patient' | 'caregiver' | 'review';
  avatar?: AvatarName;
}
