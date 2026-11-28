import { readFileSync } from 'node:fs';
import type { CaseSheet } from '@ninti/shared';
import { parseMedqaCases } from '../../apps/api/src/case-engine/import/medqa-parser.ts';

const root = new URL('../../data/cases/', import.meta.url);

export function sourceCases(): CaseSheet[] {
  const avelios = JSON.parse(readFileSync(new URL('avelios-fatigue.json', root), 'utf8')) as CaseSheet;
  const medqa = parseMedqaCases(readFileSync(new URL('agentclinic-medqa-extended.first-ten.jsonl', root), 'utf8'))[0];
  return [avelios, medqa];
}

/** What a form or MedQA row gives: a general overview, no triggers, stages or disclosure rules. */
export function brief(sheet: CaseSheet) {
  return {
    caseId: sheet.id,
    doorNote: sheet.doorNote,
    speaker: sheet.patient.speaker ?? 'patient',
    hiddenDiagnosis: sheet.meta.diagnosis,
    facts: sheet.facts.map((fact) => ({
      id: fact.id,
      category: fact.category,
      present: fact.present,
      statement: fact.clinical,
      patientWords: fact.lay,
    })),
  };
}
