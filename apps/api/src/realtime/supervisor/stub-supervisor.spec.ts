import { recall } from './stub-supervisor.js';

describe('stub supervisor recall', () => {
  it.each([
    ['What brings you in today?', 'just a bit tired lately'],
    ['Are you taking any medication?', 'nothing special'],
    ['Do you smoke?', 'now and then'],
  ])('answers "%s" with the surface answer', (question, answer) => {
    expect(recall(question).facts.map((fact) => fact.answer)).toEqual([answer]);
  });

  it('returns nothing for questions outside the case', () => {
    expect(recall('Any allergies?').facts).toEqual([]);
  });
});
