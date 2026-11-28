import type { SessionState, TurnAssessment } from '@ninti/shared';

const minTrust = 0;
const maxTrust = 4;

/** Pure: the state after one student turn moved the patient's trust and mood. */
export function applyAssessment(state: SessionState, assessment: TurnAssessment): SessionState {
  const trust = Math.min(maxTrust, Math.max(minTrust, state.trust + assessment.trustDelta));
  return { ...state, trust, mood: assessment.mood };
}
