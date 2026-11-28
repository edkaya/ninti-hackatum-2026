import type { CaseSheet, GateDecision, SessionState } from '@ninti/shared';
import { moodDelivery } from '../persona/persona-compiler.js';

export interface RecallEnvelope {
  you_can_say: string[];
  if_nothing_fits: string | null;
  holding_back: string | null;
  already_told_the_doctor: string[];
  delivery: string;
  length: string;
}

/** Tool output for `recall`: the released facts plus what was said before, as the prompting guide's "current state". */
export function recallEnvelope(caseSheet: CaseSheet, stateAfter: SessionState, decision: GateDecision): RecallEnvelope {
  const saying = new Set(decision.facts.map((fact) => fact.factId));
  const alreadyTold = Object.entries(stateAfter.factStages)
    .filter(([factId]) => !saying.has(factId))
    .flatMap(([factId, stage]) => caseSheet.facts.find((fact) => fact.id === factId)?.lay.slice(0, stage) ?? []);

  return {
    you_can_say: decision.facts.map((fact) => fact.lay),
    if_nothing_fits: decision.facts.length === 0 ? decision.fallback : null,
    holding_back:
      decision.facts.length > 0 && decision.withheld.length > 0
        ? 'Say only this much. You are not ready to tell the doctor more about it yet.'
        : null,
    already_told_the_doctor: alreadyTold,
    delivery: moodDelivery[stateAfter.mood],
    length: decision.facts.length === 0 ? 'a few words' : 'one or two short sentences',
  };
}
