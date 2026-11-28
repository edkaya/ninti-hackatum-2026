// Draft contract proposed in docs/modules/patient-engine.md and docs/modules/gate-engine.md.
export interface ReleasedFact {
  factId: string;
  stage: number;
  lay: string;
}

export interface GateDecision {
  facts: ReleasedFact[];
  /** Line to use when nothing in the case answers the question. */
  fallback: string | null;
  reasons: string[];
}
