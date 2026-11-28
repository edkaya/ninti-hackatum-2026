import type { Mood, SessionState } from '@ninti/shared';
import { assess, assessSignals } from './assess.js';

const state = (mood: Mood = 'neutral') => ({ trust: 2, mood }) as SessionState;

describe('gate assess', () => {
  it('builds trust on empathy and relieves an unsettled patient', () => {
    expect(assess(state('anxious'), { text: 'That sounds really worrying.' })).toMatchObject({ trustDelta: 1, mood: 'relieved' });
  });

  it('builds trust on empathy without forcing a calm patient into relief', () => {
    expect(assess(state(), { text: 'Take your time.' })).toMatchObject({ trustDelta: 1, mood: 'neutral' });
  });

  it('loses trust and irritates on judgement, even with an apology', () => {
    expect(assess(state('relieved'), { text: "I'm sorry, but why didn't you take your tablets?" })).toMatchObject({
      trustDelta: -1,
      mood: 'irritated',
    });
  });

  it('unsettles the patient on jargon without moving trust', () => {
    expect(assess(state(), { text: 'Any exertional angina?' })).toMatchObject({ trustDelta: 0, mood: 'anxious' });
    expect(assess(state('irritated'), { text: 'Any exertional angina?' }).mood).toBe('irritated');
  });

  it('leaves a plain question alone', () => {
    expect(assess(state('sad'), { text: 'Do you smoke?' })).toEqual({ signals: [], trustDelta: 0, mood: 'sad', reasons: [] });
  });

  it('applies the same trust and mood rules to signals the router model judged', () => {
    expect(assessSignals(state('anxious'), ['empathy'])).toMatchObject({ trustDelta: 1, mood: 'relieved' });
    expect(assessSignals(state(), ['judgemental', 'empathy'])).toMatchObject({ trustDelta: -1, mood: 'irritated' });
  });
});

