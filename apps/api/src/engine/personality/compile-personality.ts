import type { PersonalityTraits, SpeakingStyle } from '@ninti/shared';
import type { PersonalityProfile } from './personalities.js';

type Level = 0 | 1 | 2 | 3 | 4;
type Lines = Record<Level, string>;

// Behaviour only, never medical content: the case owns every fact. Empty strings mean "nothing special".
const opennessLines: Lines = {
  0: 'You tend to play things down and say it is probably nothing.',
  1: 'You are guarded and say little until you feel comfortable.',
  2: '',
  3: 'You answer openly.',
  4: 'You are open and happy to talk about how you feel.',
};
const anxietyLines: Lines = {
  0: 'You are calm and unbothered.',
  1: '',
  2: 'You are a little worried underneath.',
  3: 'You are worried and it shows: you sometimes ask whether it is serious.',
  4: 'You are very anxious: you talk fast, apologise and keep asking whether it is serious.',
};
const literacyLines: Lines = {
  0: 'You know no medical words at all; if the doctor uses one, you ask what it means.',
  1: 'You use only everyday words.',
  2: '',
  3: 'You know a few common medical words, but you do not know what is wrong with you.',
  // Reading up must not turn into guessing a diagnosis: the case's own view (ICE) is the only one she has.
  4: 'You like to understand things and ask the doctor to explain, but you never guess what is wrong with you.',
};
const humourLines: Lines = {
  0: 'You are serious.',
  1: '',
  2: 'You sometimes make a light remark.',
  3: 'You use dry humour now and then, even about your health.',
  4: 'You joke a lot to cover your nerves.',
};
const trustLines: Lines = {
  0: 'You are suspicious of doctors and need to feel respected before you open up.',
  1: 'You are wary of doctors at first.',
  2: '',
  3: '',
  4: 'You trust doctors and are glad to be here.',
};
const talkLines: Lines = {
  0: 'You answer in as few words as possible.',
  1: '',
  2: '',
  3: '',
  4: 'You drift into small stories about your life, then come back to the question.',
};

export const speakingStyles: Record<SpeakingStyle, { label: string; affect: string }> = {
  plain: { label: 'Plain', affect: 'even and matter-of-fact' },
  warm: { label: 'Warm and unhurried', affect: 'warm and unhurried' },
  brisk: { label: 'Brisk', affect: 'brisk and to the point' },
  soft: { label: 'Soft and hesitant', affect: 'soft and a little hesitant' },
  gruff: { label: 'Gruff', affect: 'gruff and clipped' },
};

const level = (value: number): Level => Math.min(4, Math.max(0, Math.round(value))) as Level;

/** Plain code, no LLM: traits → the same profile the built-ins have, so the engine and gate treat both alike. */
export function compilePersonality(
  identity: { id: string; label: string; description: string },
  traits: PersonalityTraits,
  speakingStyle: SpeakingStyle,
): PersonalityProfile {
  const t = {
    anxiety: level(traits.anxiety),
    talk: level(traits.talkativeness),
    openness: level(traits.openness),
    trust: level(traits.trustAtStart),
    literacy: level(traits.healthLiteracy),
    humour: level(traits.humour),
  };
  const behaviour = [
    opennessLines[t.openness],
    anxietyLines[t.anxiety],
    trustLines[t.trust],
    literacyLines[t.literacy],
    humourLines[t.humour],
    talkLines[t.talk],
  ].filter(Boolean);
  return {
    ...identity,
    behaviour: behaviour.join(' ') || 'You are calm and straightforward.',
    affect: speakingStyles[speakingStyle].affect,
    speech: t.talk <= 1 ? 'terse' : t.talk === 2 ? 'normal' : 'verbose',
    recall: t.anxiety >= 3 || t.literacy === 0 ? 'vague' : 'clear',
    startingTrust: t.trust,
    startingMood: t.anxiety >= 3 ? 'anxious' : 'neutral',
    surfaceFirst: t.openness <= 1,
  };
}
