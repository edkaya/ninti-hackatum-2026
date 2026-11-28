import type { StudentSignal } from './student-signal.js';

/**
 * A communication moment from the router's judgement of one student turn: every signal it heard, the student's own
 * words, and the running tally. Sent only when the turn showed at least one signal.
 */
export interface CueEvent {
  type: 'cue';
  id: string;
  signals: StudentSignal[];
  quote: string;
  tally: Record<StudentSignal, number>;
}
