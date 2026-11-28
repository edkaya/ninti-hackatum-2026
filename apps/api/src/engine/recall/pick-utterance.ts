export interface StudentTranscript {
  text: string;
  at: number;
}

/**
 * What the gate matches against: the student's transcribed words and the voice model's own reading of the
 * question (the tool argument). Either can be wrong: the transcriber mishears, the model paraphrases.
 * Only a transcript that arrived after the previous recall belongs to the current question.
 */
export function pickUtterance(
  latest: StudentTranscript | null,
  previousRecallAt: number,
  toolQuestion: string,
): { text: string; source: 'transcript+tool' | 'tool' } {
  const transcript = latest && latest.at > previousRecallAt ? latest.text.trim() : '';
  if (!transcript) return { text: toolQuestion, source: 'tool' };
  return { text: `${transcript} / ${toolQuestion}`, source: 'transcript+tool' };
}
