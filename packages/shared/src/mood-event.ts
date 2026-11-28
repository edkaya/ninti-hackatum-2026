import type { Mood } from './session-state.js';

/** Sent to the browser when the patient's mood changes (and once on connect). Trust is never sent. */
export interface MoodEvent {
  type: 'mood';
  mood: Mood;
}
