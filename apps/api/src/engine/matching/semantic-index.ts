import type { CaseSheet, MatchScores } from '@ninti/shared';

export type Vector = number[];

/** A case's phrasings as vectors, plus anchors for standard history topics the case doesn't cover. */
export interface SemanticIndex {
  facts: { id: string; vectors: Vector[] }[];
  anchors: Vector[];
}

// Questions only, no facts: a topic the case covers is dropped, the rest make the patient fall back (spike 001).
export const historyTopics: string[][] = [
  ['Do you have any allergies?', 'Are you allergic to any medicines?', 'Any reactions to drugs or food?'],
  ['Do you drink alcohol?', 'How much alcohol do you drink?', 'Do you drink beer or wine?'],
  ['Do you use any recreational drugs?', 'Have you ever taken drugs?'],
  ['Does anything run in your family?', 'Any illnesses in your parents or siblings?'],
  ['How are you sleeping?', 'Any trouble sleeping at night?'],
  ['How is your appetite?', 'Have you lost any weight?'],
  ['Have you had any illnesses in the past?', 'Any operations or hospital stays?'],
  ['What do you do for work?', 'Are you working at the moment?'],
  ['Do you smoke?', 'Do you use any tobacco?'],
  ['Are you taking any medication?', 'Do you take any tablets regularly?'],
];
// 0.8, not lower: at 0.7 the allergy anchor dropped for Avelios and "allergic to medicines?" revealed its tablets.
const coveredSimilarity = 0.8;

/** Embeddings from OpenAI are unit length, so the dot product is the cosine. */
export const cosine = (a: Vector, b: Vector): number => a.reduce((sum, value, index) => sum + value * b[index], 0);

export function buildIndex(caseSheet: CaseSheet, vectorOf: (text: string) => Vector, topics = historyTopics): SemanticIndex {
  const facts = caseSheet.facts.map((fact) => ({ id: fact.id, vectors: fact.triggers.map(vectorOf) }));
  const all = facts.flatMap((fact) => fact.vectors);
  const anchors = topics
    .map((questions) => questions.map(vectorOf))
    .filter((vectors) => !vectors.some((vector) => all.some((other) => cosine(vector, other) >= coveredSimilarity)))
    .flat();
  return { facts, anchors };
}

/** Pure: best similarity per fact over all the student's texts (transcript and the model's reading of it). */
export function scoreQuery(index: SemanticIndex, queries: Vector[]): MatchScores {
  const best = (vectors: Vector[]) => Math.max(0, ...queries.flatMap((query) => vectors.map((vector) => cosine(query, vector))));
  return {
    kind: 'similarity',
    facts: Object.fromEntries(index.facts.map((fact) => [fact.id, best(fact.vectors)])),
    notInCase: best(index.anchors),
  };
}
