import type { CaseSheet } from '@ninti/shared';
import type { InterviewPlan, PlannedFact, SafeNormal } from './interview-plan.js';
import { toInterviewSheet } from './to-interview-sheet.js';

const source = {
  id: 'c',
  version: 1,
  meta: { diagnosis: 'Myasthenia gravis' },
  patient: { ice: { ideas: 'you are unsure', concerns: 'you are unsure', expectations: 'help' } },
  communication: { iceToElicit: [], mustAskPatientQuestions: [] },
  facts: [{ id: 'opening.complaint', category: 'opening', lay: ['I see double.'] }],
} as unknown as CaseSheet;

const fact = (overrides: Partial<PlannedFact>): PlannedFact => ({
  id: 'hpi.onset',
  sourceQuote: '1-month history',
  category: 'hpi',
  present: true,
  topic: 'onset',
  disclosure: 'onTopic',
  stages: [{ lay: 'About a month.', unlock: 'matchingQuestion' }],
  minTrust: 0,
  key: true,
  questions: ['Since when?', 'Since when?', 'How long has it been?'],
  ...overrides,
});
const plan = (facts: PlannedFact[], safeNormals: SafeNormal[] = []): InterviewPlan => ({
  facts,
  safeNormals,
  patientView: { ideas: 'not sure what it is', concerns: 'that it gets worse', expectations: 'to find out' },
  ownQuestion: 'Is it serious?',
});
const sourceText = 'The patient reports a 1-month history of double vision. Drinks wine occasionally.';

describe('toInterviewSheet', () => {
  it('maps planned facts onto the case sheet', () => {
    const { sheet, issues } = toInterviewSheet(source, plan([fact({ category: 'opening', id: 'opening.x', sourceQuote: 'double vision' }), fact({})]), sourceText, 'gpt-x');
    expect(issues).toEqual([]);
    expect(sheet.version).toBe(2);
    expect(sheet.facts[0]).toMatchObject({ id: 'opening.x', disclosure: 'opening' });
    expect(sheet.facts[1]).toMatchObject({ lay: ['About a month.'], triggers: ['Since when?', 'How long has it been?'], checklist: { critical: true } });
    expect(sheet.patient.ice.concerns).toBe('that it gets worse');
    expect(sheet.communication.mustAskPatientQuestions).toEqual(['Is it serious?']);
  });

  it('drops facts that do not quote the source or name the diagnosis, and keeps the source opening', () => {
    const { sheet, issues } = toInterviewSheet(
      source,
      plan([
        fact({}),
        fact({ id: 'hpi.invented', sourceQuote: 'fever for two weeks' }),
        fact({ id: 'hpi.leak', sourceQuote: 'Drinks wine occasionally', stages: [{ lay: 'My doctor said myasthenia.', unlock: 'followUp' }] }),
      ]),
      sourceText,
      'gpt-x',
    );
    expect(sheet.facts.map((item) => item.id)).toEqual(['opening.complaint', 'hpi.onset']);
    expect(issues.join(' ')).toMatch(/hpi.invented: source quote not found.*hpi.leak: says "myasthenia".*kept the source opening fact/);
  });

  it('keeps a written patient view and gate-tuned minTrust', () => {
    const written = { ...source, patient: { ice: { ideas: 'just stress', concerns: 'the heart', expectations: 'answers' } } } as CaseSheet;
    const { sheet } = toInterviewSheet(written, plan([fact({ minTrust: 0.3 })]), sourceText, 'gpt-x');
    expect(sheet.patient.ice.ideas).toBe('just stress');
    expect(sheet.facts.find((item) => item.id === 'hpi.onset')?.minTrust).toBe(0.3);
  });

  it('keeps the source sheet when nothing valid comes back', () => {
    expect(toInterviewSheet(source, plan([fact({ sourceQuote: 'nowhere' })]), sourceText, 'gpt-x').sheet).toBe(source);
  });

  it('adds safe normal answers as marked facts, unless they leak the diagnosis or repeat a covered topic', () => {
    const normal = (topic: string, lay: string): SafeNormal => ({ topic, category: 'ros', lay, questions: [`How is your ${topic}?`] });
    const { sheet, issues } = toInterviewSheet(
      source,
      plan([fact({})], [normal('sleep', 'I sleep fine, thanks.'), normal('onset', 'No problem there.'), normal('mood', 'Nothing like myasthenia.')]),
      sourceText,
      'gpt-x',
    );
    expect(sheet.facts.find((item) => item.normal)).toMatchObject({
      id: 'normal.sleep',
      lay: ['I sleep fine, thanks.'],
      disclosure: 'onlyIfAsked',
      triggers: ['How is your sleep?'],
      checklist: { critical: false },
    });
    expect(sheet.facts.filter((item) => item.normal)).toHaveLength(1);
    expect(issues.join(' ')).toMatch(/normal.onset: topic already covered.*normal.mood: says "myasthenia"/);
  });

  it('accepts a reworded opening complaint, which comes from the door note', () => {
    const { sheet } = toInterviewSheet(source, plan([fact({ id: 'opening.vision', category: 'opening', sourceQuote: 'seeing two of everything' })]), sourceText, 'gpt-x');
    expect(sheet.facts.map((item) => item.id)).toEqual(['opening.vision']);
  });
});

