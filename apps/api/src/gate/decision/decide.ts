import type { CaseSheet, Fact, GateDecision, MatchScores, SessionState } from '@ninti/shared';
import { triggerScore } from './trigger-match.js';

const matchThreshold = 0.5;
// A fact needs this score and to be within the margin of the best one. Similarity: embedding cosine (spike 001).
// Probability: the Decisions API splits mass across facts for compound questions ("chest pain or breathless?"), so
// both halves of a split pass (spike 002).
const semanticRules = {
  similarity: { threshold: 0.55, margin: 0.04 },
  probability: { threshold: 0.25, margin: 0.35 },
} as const;
// Planned sheets give every fact a dozen phrasings, so loose word overlap reaches neighbours; keep only near-best matches.
const wordMargin = 0.15;
const maxFactsPerTurn = 2;
const maxTrust = 4;

// Meanings, not scripts: the voice model reads fixed lines out almost verbatim, every time.
// Standardized patients answer unscripted questions with a hedged "no", not "I don't know" (a live test sounded evasive).
const fallbackMeanings = {
  unsure: "Not that you've noticed; nothing like that comes to mind.",
  negative: "No, you haven't had that.",
} as const;
const normalMeaning = 'Nothing wrong there: answer normally in a few everyday words (for example that it is fine), and stay consistent with it later.';
const ownViewMeaning = 'Share your own view from "Your Own View": what you think is going on, what worries you, or what you hope for.';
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

function semanticMatches(caseSheet: CaseSheet, scores: MatchScores) {
  const scored = caseSheet.facts
    .map((fact) => ({ fact, score: scores.facts[fact.id] ?? 0 }))
    .sort((a, b) => b.score - a.score);
  const top = scored[0]?.score ?? 0;
  // A question the case doesn't answer (alcohol, swallowing…) must not grab the nearest fact.
  if (top <= scores.notInCase) return [];
  const { threshold, margin } = semanticRules[scores.kind];
  return scored.filter(({ score }) => score >= threshold && score >= top - margin);
}

function wordMatches(caseSheet: CaseSheet, text: string) {
  const scored = caseSheet.facts
    .map((fact) => ({ fact, score: triggerScore(text, fact.triggers) }))
    .filter(({ score }) => score >= matchThreshold)
    .sort((a, b) => b.score - a.score);
  const top = scored[0]?.score ?? 0;
  return scored.filter(({ score }) => score >= top - wordMargin);
}

/**
 * Pure: which facts the patient may say this turn. Never mutates the state. With `scores` (embedding similarity from
 * the Patient Engine) facts match by meaning; without, by word overlap with their phrasings.
 */
export function decide(
  caseSheet: CaseSheet,
  state: SessionState,
  utterance: { text: string; scores?: MatchScores },
): GateDecision {
  const scores = utterance.scores;
  const bestFact = Math.max(0, ...Object.values(scores?.facts ?? {}));
  if (scores?.ownView !== undefined && scores.ownView > Math.max(bestFact, scores.notInCase, scores.normal ?? 0)) {
    return { facts: [], fallback: ownViewMeaning, withheld: [], reasons: [`asks for the patient's own view (${scores.ownView.toFixed(2)})`] };
  }
  if (scores?.normal !== undefined && scores.normal > Math.max(bestFact, scores.notInCase)) {
    return { facts: [], fallback: normalMeaning, withheld: [], reasons: [`everyday topic, normal answer (${scores.normal.toFixed(2)})`] };
  }
  const matches = (scores ? semanticMatches(caseSheet, scores) : wordMatches(caseSheet, utterance.text))
    .slice(0, maxFactsPerTurn);

  if (matches.length === 0) {
    return {
      facts: [],
      fallback: fallbackMeanings[caseSheet.fallbacks.medicalNotInCase],
      withheld: [],
      reasons: [utterance.scores ? `no fact matched by meaning (not in case ${utterance.scores.notInCase.toFixed(2)})` : 'no fact matched the question'],
    };
  }

  const released = matches.map(({ fact }) => {
    const told = state.factStages[fact.id] ?? 0;
    // Downplaying, reserved and distrustful patients give the next stage only, even when asked specifically.
    // With the router, it judges depth; the word heuristic only runs without it.
    const asked = state.disclosure.surfaceFirst || scores ? null : askedStage(utterance.text, fact.lay, told);
    const wanted = scores?.depth === 'all' && !state.disclosure.surfaceFirst
      ? fact.lay.length
      : (asked ?? Math.min(told + 1, fact.lay.length));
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
