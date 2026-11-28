import type { CaseSheet, Fact, GateDecision, SessionState } from '@ninti/shared';
import { triggerScore } from './trigger-match.js';

const matchThreshold = 0.5;
const maxFactsPerTurn = 2;
const maxTrust = 4;

// Meanings, not scripts: the voice model reads fixed lines out almost verbatim, every time.
const fallbackMeanings = {
  unsure: "You are not sure and haven't noticed anything like that.",
  negative: "No, you haven't had that.",
} as const;
const guardedMeaning = "You don't feel comfortable going into that yet, so you stay vague.";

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

/** A case's `minTrust` (0–1) on the session's 0–4 trust scale. */
export function requiredTrust(minTrust: number | undefined): number {
  return Math.ceil((minTrust ?? 0) * maxTrust);
}

/**
 * Sensitive facts (`minTrust`) give their first, surface stage freely ("now and then") and hold the deeper
 * stages back until the patient trusts the student. A single-stage sensitive fact is held back entirely.
 */
function allowedStage(fact: Fact, wanted: number, trust: number): number {
  if (trust >= requiredTrust(fact.minTrust)) return wanted;
  return fact.lay.length > 1 ? Math.min(wanted, 1) : 0;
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
      withheld: [],
      reasons: ['no fact matched the question'],
    };
  }

  const released = matches.map(({ fact }) => {
    const told = state.factStages[fact.id] ?? 0;
    // Downplaying, reserved and distrustful patients give the next stage only, even when asked specifically.
    const asked = state.disclosure.surfaceFirst ? null : askedStage(utterance.text, fact.lay, told);
    const wanted = asked ?? Math.min(told + 1, fact.lay.length);
    const stage = Math.max(allowedStage(fact, wanted, state.trust), Math.min(told, wanted));
    return { fact, stage, withheld: stage < wanted };
  });
  const withheld = released.filter((entry) => entry.withheld).map(({ fact }) => fact.id);
  const facts = released
    .filter(({ stage }) => stage > 0)
    .map(({ fact, stage }) => ({ factId: fact.id, stage, lay: fact.lay[stage - 1] }));
  return {
    facts,
    fallback: facts.length > 0 ? null : withheld.length > 0 ? guardedMeaning : fallbackMeanings[caseSheet.fallbacks.medicalNotInCase],
    withheld,
    reasons: [
      ...matches.map(({ fact, score }) => `${fact.id} matched (${score.toFixed(2)})`),
      ...withheld.map((id) => `${id} held back (trust ${state.trust})`),
    ],
  };
}
