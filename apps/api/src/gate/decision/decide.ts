import type { CaseSheet, GateDecision, SessionState } from '@ninti/shared';
import { triggerScore } from './trigger-match.js';

const matchThreshold = 0.5;
const maxFactsPerTurn = 2;

// Meanings, not scripts: the voice model reads fixed lines out almost verbatim, every time.
const fallbackMeanings = {
  unsure: "You are not sure and haven't noticed anything like that.",
  negative: "No, you haven't had that.",
} as const;

/**
 * A question that names what a later stage says ("anything for your blood pressure?") gets that stage
 * directly, as SPs reveal "withheld" facts when specifically asked. Otherwise facts advance one stage.
 */
function askedStage(question: string, lay: string[], told: number): number | null {
  for (let stage = lay.length; stage > told + 1; stage--) {
    if (triggerScore(question, [lay[stage - 1]]) >= matchThreshold) return stage;
  }
  return null;
}

/** Pure: which facts the patient may say this turn. Never mutates the state. */
export function decide(caseSheet: CaseSheet, state: SessionState, utterance: { text: string }): GateDecision {
  const matches = caseSheet.facts
    .map((fact) => ({ fact, score: triggerScore(utterance.text, fact.triggers) }))
    .filter(({ score }) => score >= matchThreshold)
    .sort((a, b) => b.score - a.score)
    .slice(0, maxFactsPerTurn);

  if (matches.length === 0) {
    return {
      facts: [],
      fallback: fallbackMeanings[caseSheet.fallbacks.medicalNotInCase],
      reasons: ['no fact matched the question'],
    };
  }

  const facts = matches.map(({ fact }) => {
    const told = state.factStages[fact.id] ?? 0;
    const stage = askedStage(utterance.text, fact.lay, told) ?? Math.min(told + 1, fact.lay.length);
    return { factId: fact.id, stage, lay: fact.lay[stage - 1] };
  });
  return {
    facts,
    fallback: null,
    reasons: matches.map(({ fact, score }) => `${fact.id} matched (${score.toFixed(2)})`),
  };
}
