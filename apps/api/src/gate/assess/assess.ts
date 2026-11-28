import type { Mood, SessionState, StudentSignal, TurnAssessment } from '@ninti/shared';
import { detectSignals } from './signals.js';

const unsettled: Mood[] = ['anxious', 'sad', 'irritated'];

/**
 * Trust moves at most one step per turn and never decays on its own (integer 0–4, as in the trust models of
 * simulated-patient research). Rapport (empathy, summarising) builds it; judgement breaks it and wins.
 */
function trustDelta(signals: StudentSignal[]): TurnAssessment['trustDelta'] {
  if (signals.includes('judgemental')) return -1;
  if (signals.includes('empathy') || signals.includes('summary')) return 1;
  return 0;
}

function nextMood(mood: Mood, signals: StudentSignal[]): Mood {
  if (signals.includes('judgemental')) return 'irritated';
  if (signals.includes('jargon')) return mood === 'irritated' ? 'irritated' : 'anxious';
  if (signals.includes('empathy') && unsettled.includes(mood)) return 'relieved';
  return mood;
}

/** Pure: how one student turn moves the patient's trust and mood. Runs on every transcript, not only on `recall`. */
export function assess(state: SessionState, utterance: { text: string }): TurnAssessment {
  return assessSignals(state, detectSignals(utterance.text));
}

/** Pure: trust and mood from signals the router model judged (empathy, judgement, jargon…). */
export function assessSignals(state: SessionState, signals: StudentSignal[]): TurnAssessment {
  const delta = trustDelta(signals);
  const mood = nextMood(state.mood, signals);
  const reasons = signals.map((signal) => `heard ${signal}`);
  if (mood !== state.mood) reasons.push(`mood ${state.mood} → ${mood}`);
  return { signals, trustDelta: delta, mood, reasons };
}
