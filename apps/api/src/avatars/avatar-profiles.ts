import type { AvatarName, CaseSheet, DoorNote } from '@ninti/shared';

type Sex = 'female' | 'male';

interface AvatarProfile {
  age: number;
  sex: Sex;
  voice?: string;
}

const profiles: Record<AvatarName, AvatarProfile> = {
  Angela: { age: 63, sex: 'female' },
  Conor: { age: 34, sex: 'male' },
  Harold: { age: 71, sex: 'male' },
  Jane: { age: 25, sex: 'female' },
  Lily: { age: 29, sex: 'female' },
  Nicole: { age: 36, sex: 'female' },
  Victoria: { age: 32, sex: 'female' },
};

const defaultVoices = {
  female: { younger: 'marin', older: 'sage' },
  male: { younger: 'echo', older: 'cedar' },
} satisfies Record<Sex, Record<'younger' | 'older', string>>;

const maxAgeGap = 15;
// A mother speaking for an infant: the avatar plays her, not the child.
const motherAge = { min: 18, max: 50 };

export const avatarNames = Object.keys(profiles) as AvatarName[];

export function isAvatarName(value: unknown): value is AvatarName {
  return typeof value === 'string' && Object.hasOwn(profiles, value);
}

export function avatarVoice(name: AvatarName): string {
  const { age, sex, voice } = profiles[name];
  return voice ?? defaultVoices[sex][age > 50 ? 'older' : 'younger'];
}

/**
 * Avatars that can play the person the student talks to, best fit first: same sex, age within 15 years,
 * or the closest same-sex avatar when none is that close. The case's own default always fits.
 */
export function fittingAvatars(doorNote: Pick<DoorNote, 'age' | 'sex'>, speaker?: 'mother', caseDefault?: AvatarName): AvatarName[] {
  const sex: Sex = speaker === 'mother' ? 'female' : doorNote.sex;
  const distance = (age: number) =>
    speaker === 'mother' ? Math.max(0, motherAge.min - age, age - motherAge.max) : Math.abs(age - doorNote.age);

  const sameSex = avatarNames
    .filter((name) => profiles[name].sex === sex)
    .sort((a, b) => distance(profiles[a].age) - distance(profiles[b].age));
  const tolerance = speaker === 'mother' ? 0 : maxAgeGap;
  const close = sameSex.filter((name) => distance(profiles[name].age) <= tolerance);
  const fitting = close.length > 0 ? close : sameSex.slice(0, 1);
  return caseDefault && !fitting.includes(caseDefault) ? [caseDefault, ...fitting] : fitting;
}

/** Avatars that fit this case, best fit first. */
export function caseAvatars(caseSheet: Pick<CaseSheet, 'doorNote' | 'patient' | 'defaults'>): AvatarName[] {
  return fittingAvatars(caseSheet.doorNote, caseSheet.patient.speaker, caseSheet.defaults.avatar);
}
