import type { CaseSheet, GateDecision, SessionState } from '@ninti/shared';

/** Pure: the state after the patient was allowed to say what the gate released. */
export function applyDecision(state: SessionState, caseSheet: CaseSheet, decision: GateDecision): SessionState {
  const turn = state.turn + 1;
  const factStages = { ...state.factStages };
  const revealed = [...state.revealed];
  const topicsAsked = new Set(state.topicsAsked);

  for (const { factId, stage } of decision.facts) {
    const category = caseSheet.facts.find((fact) => fact.id === factId)?.category;
    if (category) topicsAsked.add(category);
    if (stage > (factStages[factId] ?? 0)) {
      factStages[factId] = stage;
      revealed.push({ factId, stage, turn });
    }
  }
  return { ...state, turn, factStages, revealed, topicsAsked: [...topicsAsked] };
}
