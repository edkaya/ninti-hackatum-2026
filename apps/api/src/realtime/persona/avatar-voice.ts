import type { AvatarName } from '@ninti/shared';

type Gender = 'female' | 'male';
type AgeGroup = 'younger' | 'older';

interface AvatarVoiceProfile {
  age: number;
  gender: Gender;
  voice?: string;
}

const profiles: Record<AvatarName, AvatarVoiceProfile> = {
  Angela: { age: 63, gender: 'female' },
  Conor: { age: 34, gender: 'male' },
  Harold: { age: 71, gender: 'male' },
  Jane: { age: 25, gender: 'female' },
  Lily: { age: 29, gender: 'female' },
  Nicole: { age: 36, gender: 'female' },
  Victoria: { age: 32, gender: 'female' },
};

const defaultVoices = {
  female: { younger: 'marin', older: 'sage' },
  male: { younger: 'echo', older: 'cedar' },
} satisfies Record<Gender, Record<AgeGroup, string>>;

export const avatarNames = Object.keys(profiles);

export function avatarVoice(name: AvatarName): string {
  const { age, gender, voice } = profiles[name];
  return voice ?? defaultVoices[gender][age > 50 ? 'older' : 'younger'];
}

const fallbackVoice = 'marin';

/**
 * The voice must match the face the student sees: an avatar picked in the browser wins, then the case
 * persona's avatar, then an explicit persona voice.
 */
export function resolveVoice(pickedAvatar: AvatarName | undefined, persona: { avatar?: AvatarName; voice?: string }): string {
  if (pickedAvatar) return avatarVoice(pickedAvatar);
  if (persona.voice) return persona.voice;
  return persona.avatar ? avatarVoice(persona.avatar) : fallbackVoice;
}
