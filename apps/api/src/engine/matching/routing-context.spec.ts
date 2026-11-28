import type { CaseSheet } from '@ninti/shared';
import { routingChoices, routingConversation, routingInstructions } from './routing-context.js';

const caseSheet = {
  doorNote: { name: 'Maya Reed', age: 35, sex: 'female', reasonForVisit: 'Double vision' },
  meta: { diagnosis: 'Myasthenia gravis' },
  patient: { ice: { ideas: 'not sure what it is', concerns: 'that it gets worse', expectations: 'answers' } },
  facts: [
    { id: 'opening.double', category: 'opening', lay: ['I see double.'], present: true },
    { id: 'ros.chest-pain', category: 'ros', subcategory: 'chest pain', lay: ['No chest pain.'], present: false },
    { id: 'social.alcohol', category: 'social', subcategory: 'alcohol', lay: ['Sometimes.', 'Wine most nights.'], present: true, minTrust: 0.4 },
  ],
} as unknown as CaseSheet;

describe('routing context', () => {
  it('gives the server-side router the whole case: facts in steps, flags, own view and diagnosis', () => {
    const text = routingInstructions(caseSheet);
    expect(text).toContain('- ros.chest-pain (chest pain, the patient does NOT have this): 1) No chest pain.');
    expect(text).toContain('- social.alcohol (alcohol, sensitive): 1) Sometimes. 2) Wine most nights.');
    expect(text).toContain('Hidden diagnosis (never revealed): Myasthenia gravis');
    expect(text).toContain('concern: that it gets worse');
  });

  it('offers fact ids plus own view, a normal answer and none', () => {
    expect(routingChoices(caseSheet).map((choice) => choice.value)).toEqual([
      'opening.double', 'ros.chest-pain', 'social.alcohol', 'own_view', 'normal', 'none',
    ]);
  });

  it('replays recent turns, what was told, and how the voice model heard the question', () => {
    expect(routingConversation([{ student: 'Since when?', patientSaid: '' }], 'Better with rest?', 'Does rest help?', ['opening.double'])).toEqual([
      { role: 'developer', content: 'Already told the student: opening.double.' },
      { role: 'user', content: 'Since when?' },
      { role: 'assistant', content: '(nothing specific)' },
      { role: 'user', content: 'Better with rest?\n(heard as: Does rest help?)' },
    ]);
  });
});
