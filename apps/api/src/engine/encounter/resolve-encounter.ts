import type { AvatarName, CaseSheet } from '@ninti/shared';
import { caseAvatars, isAvatarName } from '../../avatars/avatar-profiles.js';
import { builtInPersonality, type PersonalityProfile } from '../personality/personalities.js';

export interface EncounterChoice {
  personalityId?: string;
  avatar?: string;
}

export interface Encounter {
  personality: PersonalityProfile;
  avatar: AvatarName;
}

export class EncounterError extends Error {}

/**
 * Pure: the personality and avatar for one interview of this case, defaults filled in, combination checked.
 * An unknown chosen personality is an error; a case default that no longer exists (a deleted custom one) falls back to neutral.
 */
export function resolveEncounter(
  caseSheet: CaseSheet,
  choice: EncounterChoice,
  findPersonality: (id: string) => PersonalityProfile | undefined,
): Encounter {
  let personality: PersonalityProfile;
  if (choice.personalityId !== undefined) {
    const chosen = findPersonality(choice.personalityId);
    if (!chosen) throw new EncounterError(`Unknown personality ${choice.personalityId}.`);
    personality = chosen;
  } else {
    personality = findPersonality(caseSheet.defaults.personalityId) ?? builtInPersonality('neutral');
  }

  const avatar = choice.avatar ?? caseSheet.defaults.avatar;
  if (!isAvatarName(avatar)) throw new EncounterError(`Unknown avatar ${avatar}.`);
  // Age and sex are medical facts of the case, so the face has to fit them.
  if (!caseAvatars(caseSheet).includes(avatar)) {
    throw new EncounterError(`${avatar} does not fit a ${caseSheet.doorNote.age}-year-old ${caseSheet.doorNote.sex} patient.`);
  }
  return { personality, avatar };
}
