import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import type { CaseSheet } from '@ninti/shared';
import { builtInPersonality as personality, builtInPersonalityIds as personalityIds } from '../personality/personalities.js';
import { compileGreeting, compileInstructions } from './persona-compiler.js';

const caseSheet = JSON.parse(
  readFileSync(resolve(import.meta.dirname, '../../../../../data/cases/avelios-fatigue.json'), 'utf8'),
) as CaseSheet;

describe('persona compiler', () => {
  it.each(personalityIds)('gives the %s personality no case facts', (id) => {
    const instructions = compileGreeting(compileInstructions(caseSheet, personality(id), 'neutral')).toLowerCase();
    for (const fact of caseSheet.facts) {
      for (const lay of fact.lay) expect(instructions).not.toContain(lay.toLowerCase());
      expect(instructions).not.toContain(fact.clinical.toLowerCase());
    }
    expect(instructions).not.toContain('tired');
  });

  it('makes every personality of the same case sound different', () => {
    const instructions = personalityIds.map((id) => compileInstructions(caseSheet, personality(id), 'neutral'));
    expect(new Set(instructions).size).toBe(personalityIds.length);
  });

  it('keeps the case’s own view of the illness for every personality', () => {
    for (const id of personalityIds) {
      expect(compileInstructions(caseSheet, personality(id), 'neutral')).toContain(caseSheet.patient.ice.concerns);
    }
  });
});
