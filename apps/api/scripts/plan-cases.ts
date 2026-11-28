// Plans the seed cases' interview sheets once (one reasoning-model call each) and writes data/cases/planned/.
// Run: npm run plan:cases -w @ninti/api [-- <caseId> ...]. Re-plans only the cases named, or all missing ones.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import OpenAI from 'openai';
import type { CaseSheet } from '@ninti/shared';
import { medqaPatientActors, parseMedqaCases } from '../src/case-engine/import/medqa-parser.js';
import { planInterview } from '../src/case-engine/planning/plan-interview.js';
import { reviewSheet } from '../src/case-engine/planning/review-sheet.js';
import { caseBrief } from '../src/case-engine/planning/case-brief.js';

const cases = new URL('../../../data/cases/', import.meta.url);
const planned = new URL('planned/', cases);
const medqa = readFileSync(new URL('agentclinic-medqa-extended.first-ten.jsonl', cases), 'utf8');
const actors = medqaPatientActors(medqa);
const sources: CaseSheet[] = [
  JSON.parse(readFileSync(new URL('avelios-fatigue.json', cases), 'utf8')) as CaseSheet,
  ...parseMedqaCases(medqa),
];
const model = process.env.OPENAI_TEXT_MODEL || 'gpt-5.5';
const args = process.argv.slice(2).filter((arg) => !arg.endsWith('.ts'));
// --review: run only the reviewer over existing planned sheets (one cheap call each); --apply writes the result.
const reviewOnly = args.includes('--review');
const only = args.filter((arg) => !arg.startsWith('--'));
const reviewer = process.env.GATE_DECISIONS_MODEL || 'gpt-6-luna';
// --no-review: plan without the reviewer (used to restore sheets).
const skipReview = args.includes('--no-review');
const client = new OpenAI();
mkdirSync(planned, { recursive: true });

await Promise.all(sources.map(async (source) => {
  const file = new URL(`${source.id}.json`, planned);
  if (reviewOnly) {
    if (!existsSync(file) || (only.length && !only.includes(source.id))) return;
    const { hiddenDiagnosis: _hidden, ...quotable } = caseBrief(source, actors.get(source.id));
    const current = JSON.parse(readFileSync(file, 'utf8')) as CaseSheet;
    const { sheet, issues } = await reviewSheet(client, reviewer, current, JSON.stringify(quotable));
    // Report only unless --apply: a review rewrites committed seed data.
    if (args.includes('--apply')) writeFileSync(file, `${JSON.stringify(sheet, null, 2)}\n`);
    console.log(`${source.id}: ${issues.length ? issues.join('; ') : 'nothing flagged'}${args.includes('--apply') ? '' : ' (report only)'}`);
    return;
  }
  if (only.length ? !only.includes(source.id) : existsSync(file)) return;
  const started = performance.now();
  const { sheet, issues } = await planInterview(client, { planner: model, reviewer: skipReview ? undefined : reviewer }, source, actors.get(source.id));
  writeFileSync(file, `${JSON.stringify(sheet, null, 2)}\n`);
  console.log(`${source.id}: ${sheet.facts.length} facts, ${Math.round((performance.now() - started) / 1000)}s${issues.length ? `, dropped: ${issues.join('; ')}` : ''}`);
}));
