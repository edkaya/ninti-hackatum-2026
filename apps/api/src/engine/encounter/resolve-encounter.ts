import type { AvatarName, CaseSheet } from '@ninti/shared';
import { caseAvatars, isAvatarName } from '../../avatars/avatar-profiles.js';
import { isPersonalityId, personality, type PersonalityProfile } from '../personality/personalities.js';

export interface EncounterChoice {
  personalityId?: string;
  avatar?: string;
}

export interface Encounter {
  personality: PersonalityProfile;
  avatar: AvatarName;
}

export class EncounterError extends Error {}

/** Pure: the personality and avatar for one interview of this case, defaults filled in, combination checked. */
export function resolveEncounter(caseSheet: CaseSheet, choice: EncounterChoice): Encounter {
  const personalityId = choice.personalityId ?? caseSheet.defaults.personalityId;
  if (!isPersonalityId(personalityId)) throw new EncounterError(`Unknown personality ${personalityId}.`);

  const avatar = choice.avatar ?? caseSheet.defaults.avatar;
  if (!isAvatarName(avatar)) throw new EncounterError(`Unknown avatar ${avatar}.`);
  // Age and sex are medical facts of the case, so the face has to fit them.
  if (!caseAvatars(caseSheet).includes(avatar)) {
    throw new EncounterError(`${avatar} does not fit a ${caseSheet.doorNote.age}-year-old ${caseSheet.doorNote.sex} patient.`);
  }
  return { personality: personality(personalityId), avatar };
}
