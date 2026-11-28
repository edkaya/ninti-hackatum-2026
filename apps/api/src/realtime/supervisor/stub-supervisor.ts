// Stand-in for the Gate Engine (docs/modules/gate-engine.md) until cases and the real gate exist. It
// holds only the patient's surface answers from the Avelios example in docs/challenge.md, and matches
// the doctor's question by keywords instead of the planned classifier.
interface SurfaceAnswer {
  topic: string;
  asksAbout: RegExp;
  answer: string;
}

const surfaceAnswers: SurfaceAnswer[] = [
  {
    topic: 'reason for visit',
    asksAbout: /\b(brings?|brought|problem|wrong|trouble|matter|complaint|why are you here|help you|feeling)\b/i,
    answer: 'just a bit tired lately',
  },
  {
    topic: 'medication',
    asksAbout: /\b(medications?|medicines?|meds|pills?|tablets?|drugs?|prescri\w*)\b/i,
    answer: 'nothing special',
  },
  {
    topic: 'smoking',
    asksAbout: /\b(smoke|smoking|smoker|cigarettes?|tobacco)\b/i,
    answer: 'now and then',
  },
];

export interface RecallResult {
  facts: { topic: string; answer: string }[];
}

export function recall(question: string): RecallResult {
  return {
    facts: surfaceAnswers
      .filter(({ asksAbout }) => asksAbout.test(question))
      .map(({ topic, answer }) => ({ topic, answer })),
  };
}
