// Draft contract proposed in docs/modules/patient-engine.md.
import type { AvatarName } from './avatar-name.js';
import type { PersonalityId } from './personality.js';

export type Mood = 'neutral' | 'anxious' | 'sad' | 'irritated' | 'relieved';

export interface RevealedFact {
  factId: string;
  stage: number;
  turn: number;
}

export interface SessionState {
  sessionId: string;
  caseId: string;
  caseVersion: number;
  personalityId: PersonalityId;
  avatar: AvatarName;
  /** Disclosure style from the personality, applied by the gate. */
  disclosure: { surfaceFirst: boolean };
  turn: number;
  /** 0–4, never shown to the student during the interview. */
  trust: number;
  mood: Mood;
  /** factId → highest stage revealed (0 = not yet). */
  factStages: Record<string, number>;
  revealed: RevealedFact[];
  topicsAsked: string[];
}
