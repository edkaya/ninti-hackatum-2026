import { pickUtterance } from './pick-utterance.js';

describe('pickUtterance', () => {
  it('matches on both the transcript and the model’s reading of the question', () => {
    expect(pickUtterance({ text: 'I don’t know, maybe for blood pressure', at: 20 }, 10, 'Do you take tablets for blood pressure?')).toEqual({
      text: 'I don’t know, maybe for blood pressure / Do you take tablets for blood pressure?',
      source: 'transcript+tool',
    });
  });

  it('ignores a transcript that belongs to an earlier question', () => {
    expect(pickUtterance({ text: 'What brings you in?', at: 5 }, 10, 'Do you smoke?')).toEqual({ text: 'Do you smoke?', source: 'tool' });
  });

  it('uses the tool question when no transcript arrived', () => {
    expect(pickUtterance(null, 0, 'Do you smoke?').source).toBe('tool');
  });
});
