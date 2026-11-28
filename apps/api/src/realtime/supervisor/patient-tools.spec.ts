import { formatRecall } from './patient-tools.js';

describe('formatRecall', () => {
  it('passes on only the allowed facts', () => {
    const text = formatRecall({ facts: [{ topic: 'smoking', answer: 'now and then' }] });
    expect(text).toContain('smoking: "now and then"');
    expect(text).toContain('nothing more');
  });

  it('tells the patient to stay vague when nothing may be revealed', () => {
    expect(formatRecall({ facts: [] })).toContain('Do not confirm or deny');
  });
});
