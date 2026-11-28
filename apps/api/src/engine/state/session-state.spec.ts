import type { CaseSheet } from '@ninti/shared';
import { builtInPersonality } from '../personality/personalities.js';
import { applyAssessment } from './apply-assessment.js';
import { applyDecision } from './apply-decision.js';
import { createSessionState } from './session-state.js';

const caseSheet = {
  id: 'c',
  version: 1,
  facts: [{ id: 'social.smoking', category: 'social' }],
} as unknown as CaseSheet;
const encounter = { personality: builtInPersonality('distrustful'), avatar: 'Harold' as const };

describe('session state', () => {
  it('starts from the personality', () => {
    expect(createSessionState('s', caseSheet, encounter)).toMatchObject({
      personalityId: 'distrustful',
      avatar: 'Harold',
      trust: 1,
      mood: 'neutral',
      disclosure: { surfaceFirst: true },
      turn: 0,
      revealed: [],
    });
  });

  it('records newly revealed stages in the ledger, once', () => {
    const start = createSessionState('s', caseSheet, encounter);
    const decision = { facts: [{ factId: 'social.smoking', stage: 1, lay: 'Now and then.' }], fallback: null, withheld: [], reasons: [] };
    const once = applyDecision(start, caseSheet, decision);
    const again = applyDecision(once, caseSheet, decision);

    expect(once.factStages).toEqual({ 'social.smoking': 1 });
    expect(again.revealed).toEqual([{ factId: 'social.smoking', stage: 1, turn: 1 }]);
    expect(again.topicsAsked).toEqual(['social']);
    expect(start.revealed).toEqual([]);
  });

  it('moves trust one step within 0–4 and takes the assessed mood', () => {
    const start = createSessionState('s', caseSheet, encounter);
    const down = applyAssessment(start, { signals: ['judgemental'], trustDelta: -1, mood: 'irritated', reasons: [] });
    const floor = applyAssessment(down, { signals: ['judgemental'], trustDelta: -1, mood: 'irritated', reasons: [] });
    expect([down.trust, floor.trust, floor.mood]).toEqual([0, 0, 'irritated']);
    const top = { ...start, trust: 4 };
    expect(applyAssessment(top, { signals: ['empathy'], trustDelta: 1, mood: 'relieved', reasons: [] }).trust).toBe(4);
  });
});
