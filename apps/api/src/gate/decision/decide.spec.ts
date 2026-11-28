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
  personaId: 'downplaying',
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

  it('repeats the last stage once a fact is fully told', () => {
    const decision = decide(caseSheet, state({ 'social.smoking': 3 }), { text: 'Do you smoke?' });
    expect(decision.facts.map((fact) => fact.stage)).toEqual([3]);
  });

  it('uses the case fallback when nothing matches', () => {
    const decision = decide(caseSheet, state(), { text: 'Any allergies?' });
    expect(decision).toMatchObject({ facts: [], fallback: "You are not sure and haven't noticed anything like that." });
  });

  it('does not mutate the session state', () => {
    const before = state({ 'social.smoking': 1 });
    const snapshot = structuredClone(before);
    decide(caseSheet, before, { text: 'Do you smoke?' });
    expect(before).toEqual(snapshot);
  });
});
