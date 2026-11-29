import { areaForCategory, coverageStates, cueFor } from './coverage.js';

describe('coverage', () => {
  it('maps fact categories to history areas', () => {
    expect([areaForCategory('opening'), areaForCategory('allergy'), areaForCategory('social')]).toEqual(['complaint', 'medication', 'lifestyle']);
  });

  it('shows not yet, asked and followed up, never how much is left', () => {
    expect(coverageStates({ complaint: 2, family: 1 })).toMatchObject({ complaint: 'followedUp', family: 'asked', worries: 'notYet' });
  });

  it('picks one cue per turn, the most useful first', () => {
    expect(cueFor(['open-question', 'judgemental', 'empathy'])).toBe('judgemental');
    expect(cueFor(['open-question'])).toBeNull();
    expect(cueFor([])).toBeNull();
  });
});
