import type { FactCategory } from './case-sheet.js';

/** One planned fact as a teacher sees it on the door note's "Reveal the case". Never includes the diagnosis. */
export interface CasePlanFact {
  id: string;
  category: FactCategory;
  topic: string;
  /** What the patient says, step by step. */
  stages: string[];
  needsTrust: boolean;
  key: boolean;
  normal: boolean;
  present: boolean;
}

export interface CasePlan {
  caseId: string;
  facts: CasePlanFact[];
}
