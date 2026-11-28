// Contract: docs/plans/0012-custom-personalities.md.
export type BuiltInPersonalityId = 'neutral' | 'anxious' | 'downplaying' | 'chatty' | 'reserved' | 'irritable' | 'distrustful';

/** A built-in id, or `custom-<uuid>` for one a teacher created. Checked at runtime by the Patient Engine. */
export type PersonalityId = string;

/** Each trait runs 0–4, low to high. */
export interface PersonalityTraits {
  /** Calm ↔ panicky. */
  anxiety: number;
  /** Brief ↔ rambling. */
  talkativeness: number;
  /** Plays things down ↔ forthcoming. */
  openness: number;
  /** Wary ↔ open book; the gate's starting trust. */
  trustAtStart: number;
  /** Lay words only ↔ reads up online. */
  healthLiteracy: number;
  /** Serious ↔ dry jokes. */
  humour: number;
}

export type SpeakingStyle = 'plain' | 'warm' | 'brisk' | 'soft' | 'gruff';

/** Browser-safe description of a personality the student can choose. */
export interface PersonalitySummary {
  id: PersonalityId;
  label: string;
  description: string;
  builtIn: boolean;
  traits: PersonalityTraits;
  speakingStyle: SpeakingStyle;
}
