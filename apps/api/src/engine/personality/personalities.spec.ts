import { isPersonalityId, personality, personalityIds, personalitySummaries } from './personalities.js';

describe('personalities', () => {
  it('offers seven distinct behaviours', () => {
    expect(personalityIds).toHaveLength(7);
    expect(new Set(personalityIds.map((id) => personality(id).behaviour)).size).toBe(7);
  });

  it('keeps medical content out of every profile', () => {
    for (const id of personalityIds) {
      expect(JSON.stringify(personality(id)).toLowerCase()).not.toMatch(/symptom|pain|tired|smok|medication|diagnos/);
    }
  });

  it('gives the browser only labels and descriptions', () => {
    expect(Object.keys(personalitySummaries()[0]).sort()).toEqual(['description', 'id', 'label']);
  });

  it.each(['neutral', 'distrustful'])('recognises %s', (id) => expect(isPersonalityId(id)).toBe(true));
  it.each(['brave', 'toString', 3])('rejects %s', (id) => expect(isPersonalityId(id)).toBe(false));
});
