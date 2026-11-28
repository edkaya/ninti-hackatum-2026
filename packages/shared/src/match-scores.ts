/** How well one student question fits each fact, computed by the Patient Engine and passed to the pure gate. */
export interface MatchScores {
  /** `probability`: a Decisions API distribution over the facts and "none". `similarity`: embedding cosine. */
  kind: 'probability' | 'similarity';
  /** factId → probability, or best cosine similarity to any of the fact's planned phrasings. */
  facts: Record<string, number>;
  /** Probability of "no fact answers this", or similarity to uncovered history topics; at or above the best fact, nothing is revealed. */
  notInCase: number;
  /** Probability that the student asks for the patient's own view (ideas, concerns, expectations), which lives in the prompt. */
  ownView?: number;
  /** Probability that an everyday normal answer is right ("no, I sleep fine"): the topic is not in the case and can't mislead. */
  normal?: number;
  /** How much of the chosen fact to reveal: one more step, or everything at once (a specific, well-aimed question). */
  depth?: 'next' | 'all';
}
