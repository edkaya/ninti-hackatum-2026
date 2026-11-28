import type { PersonalityTraits, SpeakingStyle } from './personality.js';

/** A teacher's own personality. Label and description are for people only; the voice model never sees them. */
export interface CreatePersonalityRequest {
  label: string;
  description?: string;
  traits: PersonalityTraits;
  speakingStyle: SpeakingStyle;
}
