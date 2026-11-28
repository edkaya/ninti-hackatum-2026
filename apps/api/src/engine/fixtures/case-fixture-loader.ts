import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import type { CaseSheet } from '@ninti/shared';

// Stand-in until the Case Engine serves cases (docs/modules/case-engine.md, P1): reads the seed JSON directly.
const casesDir = resolve(import.meta.dirname, '../../../../../data/cases');

export function loadCaseFixture(caseId: string): CaseSheet {
  if (!/^[a-z0-9-]+$/.test(caseId)) throw new Error(`Invalid case id ${caseId}.`);
  return JSON.parse(readFileSync(resolve(casesDir, `${caseId}.json`), 'utf8')) as CaseSheet;
}
