import { readdirSync, readFileSync } from 'node:fs';
import type { CaseSheet } from '@ninti/shared';

// The seed library: one planned interview sheet per avatar (`npm run plan:cases -w @ninti/api`), loaded into the
// database when missing.
const seedDirectory = new URL('../../../../data/cases/planned/', import.meta.url);

export function seedCases(): CaseSheet[] {
  return readdirSync(seedDirectory)
    .filter((file) => file.endsWith('.json'))
    .sort()
    .map((file) => JSON.parse(readFileSync(new URL(file, seedDirectory), 'utf8')) as CaseSheet);
}
