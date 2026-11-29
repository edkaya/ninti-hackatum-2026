import { scoreTone } from './score-tone';

describe('scoreTone', () => {
  it('splits facts reached into thirds: 0–5 red, 6–10 orange, 11–15 green', () => {
    expect([0, 5, 6, 10, 11, 15].map((value) => scoreTone(value, 15))).toEqual(['low', 'low', 'mid', 'mid', 'high', 'high']);
  });

  it('works on percentages and treats an empty case as low', () => {
    expect([10, 34, 67].map((value) => scoreTone(value, 100))).toEqual(['low', 'mid', 'high']);
    expect(scoreTone(0, 0)).toBe('low');
  });
});
