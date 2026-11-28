import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import type { CaseSheet } from '@ninti/shared';
import { compileGreeting, compileInstructions } from './persona-compiler.js';

const caseSheet = JSON.parse(
  readFileSync(resolve(import.meta.dirname, '../../../../../data/cases/avelios-fatigue.json'), 'utf8'),
) as CaseSheet;

describe('persona compiler', () => {
  it.each(caseSheet.personas.map((persona) => [persona.id, persona] as const))(
    'gives the %s persona no case facts',
    (_id, persona) => {
      const instructions = compileGreeting(compileInstructions(caseSheet, persona, 'neutral')).toLowerCase();
      for (const fact of caseSheet.facts) {
        for (const lay of fact.lay) expect(instructions).not.toContain(lay.toLowerCase());
        expect(instructions).not.toContain(fact.clinical.toLowerCase());
      }
      expect(instructions).not.toContain('tired');
    },
  );

  it('makes two personas of the same case sound different', () => {
    const [first, second] = caseSheet.personas;
    expect(compileInstructions(caseSheet, first, 'neutral')).not.toEqual(compileInstructions(caseSheet, second, 'neutral'));
  });
});
