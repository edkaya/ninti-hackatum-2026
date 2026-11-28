import type { AvatarName, CaseSheet, PersonalityId } from '@ninti/shared';

interface LegacyPersona {
  personality?: string;
  avatar?: AvatarName;
  speaker?: 'mother';
  ice?: CaseSheet['patient']['ice'];
}

const unsureIce = { ideas: 'you are unsure', concerns: 'you are unsure', expectations: 'help understanding what is happening' };

/**
 * Cases saved before plan 0009 embedded `personas[]`. Converts them on read: the first persona's
 * personality and avatar become the case defaults, its speaker and ICE move to the case.
 */
export function toCurrentShape(raw: CaseSheet & { personas?: LegacyPersona[] }): CaseSheet {
  if (raw.patient && raw.defaults) return raw;
  const { personas, ...rest } = raw;
  const first = personas?.[0] ?? {};
  return {
    ...rest,
    patient: { speaker: first.speaker, ice: first.ice ?? unsureIce },
    defaults: {
      personalityId: (first.personality ?? 'neutral') as PersonalityId,
      avatar: first.avatar ?? 'Harold',
    },
  };
}
