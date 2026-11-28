import type { CaseSheet } from '@ninti/shared';
import { applyDecision } from './apply-decision.js';
import { createSessionState } from './session-state.js';

const caseSheet = {
  id: 'c',
  version: 1,
  facts: [{ id: 'social.smoking', category: 'social' }],
} as unknown as CaseSheet;
const persona = { id: 'p', personality: 'distrustful' } as never;

describe('session state', () => {
  it('starts from the persona baseline', () => {
    expect(createSessionState('s', caseSheet, persona)).toMatchObject({ trust: 1, mood: 'neutral', turn: 0, revealed: [] });
  });

  it('records newly revealed stages in the ledger, once', () => {
    const start = createSessionState('s', caseSheet, persona);
    const decision = { facts: [{ factId: 'social.smoking', stage: 1, lay: 'Now and then.' }], fallback: null, reasons: [] };
    const once = applyDecision(start, caseSheet, decision);
    const again = applyDecision(once, caseSheet, decision);

    expect(once.factStages).toEqual({ 'social.smoking': 1 });
    expect(again.revealed).toEqual([{ factId: 'social.smoking', stage: 1, turn: 1 }]);
    expect(again.topicsAsked).toEqual(['social']);
    expect(start.revealed).toEqual([]);
  });
});
