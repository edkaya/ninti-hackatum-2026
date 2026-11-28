import type { CaseSheet, SessionState } from '@ninti/shared';
import { recallEnvelope } from './recall-envelope.js';

const caseSheet = {
  facts: [
    { id: 'pc.tiredness', lay: ['Just a bit tired lately, really.'] },
    { id: 'social.smoking', lay: ['Now and then.', 'About a pack a day.'] },
  ],
} as unknown as CaseSheet;
const state = (factStages: Record<string, number>) => ({ factStages, mood: 'anxious' }) as unknown as SessionState;

describe('recallEnvelope', () => {
  it('passes on the released facts and what was said before', () => {
    const envelope = recallEnvelope(caseSheet, state({ 'pc.tiredness': 1, 'social.smoking': 2 }), {
      facts: [{ factId: 'social.smoking', stage: 2, lay: 'About a pack a day.' }],
      fallback: null,
      withheld: [],
      reasons: [],
    });
    expect(envelope).toMatchObject({
      you_can_say: ['About a pack a day.'],
      if_nothing_fits: null,
      already_told_the_doctor: ['Just a bit tired lately, really.'],
      delivery: 'a little fast and hesitant',
    });
  });

  it('offers the fallback when nothing may be said', () => {
    const envelope = recallEnvelope(caseSheet, state({}), { facts: [], fallback: 'Not that I have noticed.', withheld: [], reasons: [] });
    expect(envelope).toMatchObject({ you_can_say: [], if_nothing_fits: 'Not that I have noticed.', length: 'a few words' });
  });

  it('tells the patient to hold back when the gate withheld a deeper stage', () => {
    const envelope = recallEnvelope(caseSheet, state({ 'social.smoking': 1 }), {
      facts: [{ factId: 'social.smoking', stage: 1, lay: 'Now and then.' }],
      fallback: null,
      withheld: ['social.smoking'],
      reasons: [],
    });
    expect(envelope).toMatchObject({ you_can_say: ['Now and then.'], holding_back: expect.stringContaining('not ready') });
  });
});
