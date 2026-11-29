import type { Mood } from './session-state.js';

/**
 * The patient's state for the interview room, sent once on connect and whenever mood or trust changes. Trust is the
 * gate's 0–4 level: shown in the room so the student sees how their manner lands, never which facts it unlocks.
 */
export interface MoodEvent {
  type: 'mood';
  mood: Mood;
  trust: number;
}
