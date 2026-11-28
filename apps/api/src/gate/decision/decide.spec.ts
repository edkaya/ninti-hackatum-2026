import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import type { CaseSheet, SessionState } from '@ninti/shared';
import { decide } from './decide.js';

const caseSheet = JSON.parse(
  readFileSync(resolve(import.meta.dirname, '../../../../../data/cases/avelios-fatigue.json'), 'utf8'),
) as CaseSheet;

const state = (factStages: Record<string, number> = {}): SessionState => ({
  sessionId: 's',
  caseId: caseSheet.id,
  caseVersion: 1,
  personalityId: 'neutral',
  avatar: 'Harold',
  disclosure: { surfaceFirst: false },
  turn: 1,
  trust: 2,
  mood: 'neutral',
  factStages,
  revealed: [],
  topicsAsked: [],
});

describe('gate decide (tracer matcher)', () => {
  it.each([
    ['What brings you in today?', 'pc.tiredness', 'Just a bit tired lately, really.'],
    ['Are you taking any medication?', 'med.bp-tablets', 'Nothing special.'],
    ['Do you smoke?', 'social.smoking', 'Now and then.'],
    ['Do you have any chest pain?', 'hpi.exertional-chest-tightness', 'Well… my chest gets a bit tight when I take the stairs.'],
  ])('answers "%s" with the first stage of %s', (question, factId, lay) => {
    expect(decide(caseSheet, state(), { text: question }).facts).toEqual([{ factId, stage: 1, lay }]);
  });

  it('advances a fact one stage per matching question', () => {
    const decision = decide(caseSheet, state({ 'social.smoking': 1 }), { text: 'How much do you smoke?' });
    expect(decision.facts).toEqual([{ factId: 'social.smoking', stage: 2, lay: "Well… about a pack a day, if I'm honest." }]);
  });

  it('jumps to the stage a specific question asks about', () => {
    const decision = decide(caseSheet, state(), { text: 'Do you take anything for your blood pressure?' });
    expect(decision.facts).toEqual([
      { factId: 'med.bp-tablets', stage: 2, lay: 'Oh — well, I do have tablets for my blood pressure.' },
    ]);
  });

  it('gives a downplaying patient only the next stage, even when asked specifically', () => {
    const downplaying = { ...state(), disclosure: { surfaceFirst: true } };
    const decision = decide(caseSheet, downplaying, { text: 'Do you take anything for your blood pressure?' });
    expect(decision.facts.map((fact) => fact.stage)).toEqual([1]);
  });

  it('repeats the last stage once a fact is fully told', () => {
    const decision = decide(caseSheet, state({ 'social.smoking': 3 }), { text: 'Do you smoke?' });
    expect(decision.facts.map((fact) => fact.stage)).toEqual([3]);
  });

  it('uses the case fallback when nothing matches', () => {
    const decision = decide(caseSheet, state(), { text: 'Any allergies?' });
    expect(decision).toMatchObject({ facts: [], fallback: "Not that you've noticed; nothing like that comes to mind." });
  });

  it('does not mutate the session state', () => {
    const before = state({ 'social.smoking': 1 });
    const snapshot = structuredClone(before);
    decide(caseSheet, before, { text: 'Do you smoke?' });
    expect(before).toEqual(snapshot);
  });

  describe('trust', () => {
    const withTrust = (trust: number, factStages: Record<string, number> = {}) => ({ ...state(factStages), trust });

    it('gives the surface stage of a sensitive fact at any trust', () => {
      expect(decide(caseSheet, withTrust(0), { text: 'Do you smoke?' })).toMatchObject({
        facts: [{ factId: 'social.smoking', stage: 1 }],
        withheld: [],
      });
    });

    it('holds the deeper stages back until trust reaches minTrust', () => {
      const low = decide(caseSheet, withTrust(1, { 'social.smoking': 1 }), { text: 'How much do you smoke?' });
      expect(low).toMatchObject({ facts: [{ factId: 'social.smoking', stage: 1 }], withheld: ['social.smoking'] });
      const enough = decide(caseSheet, withTrust(2, { 'social.smoking': 1 }), { text: 'How much do you smoke?' });
      expect(enough).toMatchObject({ facts: [{ factId: 'social.smoking', stage: 2 }], withheld: [] });
    });

    it('holds a single-stage sensitive fact back entirely, with a guarded meaning', () => {
      const guarded = {
        ...caseSheet,
        facts: [{ ...caseSheet.facts[3], lay: ['About a pack a day.'], minTrust: 0.75 }],
      };
      expect(decide(guarded, withTrust(2), { text: 'Do you smoke?' })).toMatchObject({
        facts: [],
        withheld: ['social.smoking'],
        fallback: expect.stringContaining('comfortable'),
      });
    });
  });

  describe('matching by meaning', () => {
    const scores = (facts: Record<string, number>, notInCase = 0) => ({ kind: 'similarity' as const, facts, notInCase });

    it('releases both halves of a compound question when the probability splits', () => {
      const split = { kind: 'probability' as const, facts: { 'pc.tiredness': 0.46, 'social.smoking': 0.44 }, notInCase: 0.1 };
      expect(decide(caseSheet, state(), { text: 'x', scores: split }).facts).toHaveLength(2);
      const none = { kind: 'probability' as const, facts: { 'pc.tiredness': 0.3 }, notInCase: 0.7 };
      expect(decide(caseSheet, state(), { text: 'x', scores: none }).facts).toEqual([]);
    });

    it('takes the best fact by similarity, ignoring word overlap', () => {
      const decision = decide(caseSheet, state(), { text: 'How is your get-up-and-go?', scores: scores({ 'pc.tiredness': 0.82, 'social.smoking': 0.4 }) });
      expect(decision.facts.map((fact) => fact.factId)).toEqual(['pc.tiredness']);
    });

    it('reveals two facts only when both are close to the best', () => {
      const both = decide(caseSheet, state(), { text: 'x', scores: scores({ 'pc.tiredness': 0.8, 'social.smoking': 0.78 }) });
      expect(both.facts).toHaveLength(2);
      const one = decide(caseSheet, state(), { text: 'x', scores: scores({ 'pc.tiredness': 0.8, 'social.smoking': 0.7 }) });
      expect(one.facts).toHaveLength(1);
    });

    it('falls back when a topic outside the case is closer than any fact', () => {
      const decision = decide(caseSheet, state(), { text: 'Do you drink?', scores: scores({ 'social.smoking': 0.61 }, 0.9) });
      expect(decision).toMatchObject({ facts: [], fallback: "Not that you've noticed; nothing like that comes to mind." });
    });

    it('points the patient to her own view when the student asks for it', () => {
      const decision = decide(caseSheet, state(), { text: 'x', scores: { kind: 'probability', facts: { 'pc.tiredness': 0.1 }, notInCase: 0.1, ownView: 0.8 } });
      expect(decision).toMatchObject({ facts: [], fallback: expect.stringContaining('Your Own View') });
    });

    it('falls back below the similarity threshold', () => {
      expect(decide(caseSheet, state(), { text: 'x', scores: scores({ 'pc.tiredness': 0.5 }) }).facts).toEqual([]);
    });

    it('still holds trust-gated stages back', () => {
      const low = { ...state({ 'social.smoking': 1 }), trust: 1 };
      expect(decide(caseSheet, low, { text: 'x', scores: scores({ 'social.smoking': 0.9 }) }).withheld).toEqual(['social.smoking']);
    });
  });

  describe('router judgements', () => {
    const routed = (extra: object) => ({ kind: 'probability' as const, facts: { 'social.smoking': 0.1 }, notInCase: 0.1, ...extra });

    it('answers an everyday topic normally', () => {
      expect(decide(caseSheet, state(), { text: 'How do you sleep?', scores: routed({ normal: 0.9 }) })).toMatchObject({
        facts: [],
        fallback: expect.stringContaining('answer normally'),
      });
    });

    it('reveals everything at once for a well-aimed question, but still respects trust', () => {
      const all = routed({ facts: { 'social.smoking': 0.95 }, depth: 'all' });
      expect(decide(caseSheet, state(), { text: 'x', scores: all }).facts).toMatchObject([{ factId: 'social.smoking', stage: 3 }]);
      expect(decide(caseSheet, { ...state(), trust: 1 }, { text: 'x', scores: all })).toMatchObject({
        facts: [{ stage: 1 }],
        withheld: ['social.smoking'],
      });
    });

    it('keeps a surface-first personality to one step even when the router says all', () => {
      const all = routed({ facts: { 'social.smoking': 0.95 }, depth: 'all' });
      const downplaying = { ...state(), disclosure: { surfaceFirst: true } };
      expect(decide(caseSheet, downplaying, { text: 'x', scores: all }).facts).toMatchObject([{ stage: 1 }]);
    });
  });
});

