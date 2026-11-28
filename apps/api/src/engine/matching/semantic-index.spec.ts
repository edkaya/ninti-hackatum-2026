import type { CaseSheet } from '@ninti/shared';
import { buildIndex, scoreQuery } from './semantic-index.js';

// Unit vectors on named axes stand in for embeddings.
const axes = ['tired', 'smoke', 'alcohol', 'allergy'];
const vector = (text: string) => axes.map((axis) => (text.toLowerCase().includes(axis) ? 1 : 0));
const sheet = {
  facts: [
    { id: 'pc.tiredness', triggers: ['Are you tired?'] },
    { id: 'social.smoking', triggers: ['Do you smoke?'] },
  ],
} as unknown as CaseSheet;
const topics = [['Any smoke?'], ['Any alcohol?'], ['Any allergy?']];

describe('semantic index', () => {
  it('keeps anchors only for history topics the case does not cover', () => {
    const index = buildIndex(sheet, vector, topics);
    expect(index.anchors).toEqual([vector('alcohol'), vector('allergy')]);
  });

  it('scores each fact by its closest phrasing over all student texts', () => {
    const index = buildIndex(sheet, vector, topics);
    expect(scoreQuery(index, [vector('tired'), vector('smoke')])).toEqual({
      kind: 'similarity',
      facts: { 'pc.tiredness': 1, 'social.smoking': 1 },
      notInCase: 0,
    });
    expect(scoreQuery(index, [vector('alcohol')])).toMatchObject({ facts: { 'pc.tiredness': 0 }, notInCase: 1 });
  });
});
