import type { Mood } from './session-state.js';
import type { StudentSignal } from './student-signal.js';

/** The gate's verdict on one student turn. The Patient Engine applies it to the session state. */
export interface TurnAssessment {
  signals: StudentSignal[];
  trustDelta: -1 | 0 | 1;
  mood: Mood;
  reasons: string[];
}
