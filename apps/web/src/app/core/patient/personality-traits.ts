import type { PersonalityTraits, SpeakingStyle } from '@ninti/shared';

/** Slider labels for the six traits, low → high, in the order the editor shows them. */
export const traitScales: { key: keyof PersonalityTraits; label: string; low: string; high: string }[] = [
  { key: 'anxiety', label: 'Anxiety', low: 'Calm', high: 'Panicky' },
  { key: 'talkativeness', label: 'Talkativeness', low: 'Brief', high: 'Rambling' },
  { key: 'openness', label: 'Openness', low: 'Plays it down', high: 'Forthcoming' },
  { key: 'trustAtStart', label: 'Trust at start', low: 'Wary', high: 'Open book' },
  { key: 'healthLiteracy', label: 'Health literacy', low: 'Lay words only', high: 'Reads up online' },
  { key: 'humour', label: 'Humour', low: 'Serious', high: 'Dry jokes' },
];

export const speakingStyleOptions: { id: SpeakingStyle; label: string }[] = [
  { id: 'plain', label: 'Plain' },
  { id: 'warm', label: 'Warm and unhurried' },
  { id: 'brisk', label: 'Brisk' },
  { id: 'soft', label: 'Soft and hesitant' },
  { id: 'gruff', label: 'Gruff' },
];
