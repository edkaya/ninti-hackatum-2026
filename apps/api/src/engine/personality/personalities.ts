import type { Mood, PersonalityId, PersonalitySummary } from '@ninti/shared';

export interface PersonalityProfile extends PersonalitySummary {
  /** How the patient behaves, written for the voice model. */
  behaviour: string;
  affect: string;
  speech: 'terse' | 'normal' | 'verbose';
  recall: 'clear' | 'vague';
  startingTrust: number;
  startingMood: Mood;
  /** Reveal staged facts one stage at a time, even when asked specifically. */
  surfaceFirst: boolean;
}

// Conversational styles in the spirit of Patient-Ψ and PatientSim: behaviour only, never medical content.
const profiles: Record<PersonalityId, PersonalityProfile> = {
  neutral: {
    id: 'neutral',
    label: 'Neutral',
    description: 'Calm and straightforward. Answers what is asked.',
    behaviour: 'You are calm and straightforward.',
    affect: 'calm and plain',
    speech: 'normal',
    recall: 'clear',
    startingTrust: 3,
    startingMood: 'neutral',
    surfaceFirst: false,
  },
  anxious: {
    id: 'anxious',
    label: 'Anxious',
    description: 'Worried, talks quickly, asks whether it is serious.',
    behaviour: 'You are worried and it shows: you talk a little fast, apologise, and sometimes ask whether it is serious.',
    affect: 'worried, keeps apologising',
    speech: 'verbose',
    recall: 'vague',
    startingTrust: 2,
    startingMood: 'anxious',
    surfaceFirst: false,
  },
  downplaying: {
    id: 'downplaying',
    label: 'Downplaying',
    description: 'Brushes things off; the real story needs follow-up questions.',
    behaviour: 'You tend to play things down and say it is probably nothing.',
    affect: 'friendly but brushes things off, slightly uneasy about being at the doctor',
    speech: 'terse',
    recall: 'vague',
    startingTrust: 2,
    startingMood: 'neutral',
    surfaceFirst: true,
  },
  chatty: {
    id: 'chatty',
    label: 'Chatty',
    description: 'Talkative, drifts into stories, needs gentle steering.',
    behaviour: 'You are talkative and drift into small stories about your life, then come back to the question.',
    affect: 'warm and talkative',
    speech: 'verbose',
    recall: 'clear',
    startingTrust: 3,
    startingMood: 'neutral',
    surfaceFirst: false,
  },
  reserved: {
    id: 'reserved',
    label: 'Reserved',
    description: 'Polite but guarded; says little until comfortable.',
    behaviour: 'You are reserved: polite, but you say little until you feel comfortable.',
    affect: 'polite and guarded',
    speech: 'terse',
    recall: 'clear',
    startingTrust: 2,
    startingMood: 'neutral',
    surfaceFirst: true,
  },
  irritable: {
    id: 'irritable',
    label: 'Irritable',
    description: 'Impatient and easily annoyed by being rushed.',
    behaviour: 'You are short-tempered today and easily annoyed by being rushed.',
    affect: 'impatient, a little annoyed about waiting',
    speech: 'terse',
    recall: 'clear',
    startingTrust: 2,
    startingMood: 'irritated',
    surfaceFirst: false,
  },
  distrustful: {
    id: 'distrustful',
    label: 'Distrustful',
    description: 'Wary of doctors; needs to feel respected before opening up.',
    behaviour: 'You are wary of doctors and need to feel respected before you open up.',
    affect: 'wary and a little defensive',
    speech: 'terse',
    recall: 'vague',
    startingTrust: 1,
    startingMood: 'neutral',
    surfaceFirst: true,
  },
};

export const personalityIds = Object.keys(profiles) as PersonalityId[];

export function isPersonalityId(value: unknown): value is PersonalityId {
  return typeof value === 'string' && Object.hasOwn(profiles, value);
}

export function personality(id: PersonalityId): PersonalityProfile {
  return profiles[id];
}

export function personalitySummaries(): PersonalitySummary[] {
  return personalityIds.map((id) => {
    const { label, description } = profiles[id];
    return { id, label, description };
  });
}
