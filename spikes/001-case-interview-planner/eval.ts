import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import OpenAI from 'openai';
import type { CaseSheet, Fact, SessionState } from '@ninti/shared';
import { decide } from '../../apps/api/src/gate/decision/decide.ts';
import { applyDecision } from '../../apps/api/src/engine/state/apply-decision.ts';
import { sourceCases } from './briefs.ts';

interface PlannedFact {
  id: string; sourceQuote: string; category: Fact['category']; present: boolean; topic: string;
  disclosure: 'volunteer' | 'onTopic' | 'onlyIfAsked'; stages: { lay: string; unlock: string }[];
  minTrust: number; key: boolean; questions: string[];
}
const questions = JSON.parse(readFileSync(new URL('questions.json', import.meta.url), 'utf8'));
const planned = (caseId: string): PlannedFact[] =>
  JSON.parse(readFileSync(new URL(`out/${caseId}.sheet.json`, import.meta.url), 'utf8')).sheet.facts;

function asCaseSheet(source: CaseSheet, facts: PlannedFact[]): CaseSheet {
  return {
    ...source,
    facts: facts.map((fact) => ({
      id: fact.id, category: fact.category, clinical: fact.sourceQuote, lay: fact.stages.map((stage) => stage.lay),
      disclosure: fact.disclosure === 'volunteer' ? 'volunteer' : fact.disclosure, minTrust: fact.minTrust || undefined,
      present: fact.present, triggers: fact.questions, checklist: { weight: 1, critical: fact.key },
    })),
  };
}

const neutral = (sheet: CaseSheet): SessionState => ({
  sessionId: 's', caseId: sheet.id, caseVersion: 1, personalityId: 'neutral', avatar: sheet.defaults.avatar,
  disclosure: { surfaceFirst: false }, turn: 0, trust: 3, mood: 'neutral', factStages: {}, revealed: [], topicsAsked: [],
});

const said = (expect: string[], lay: string[]) => {
  const text = lay.join(' ').toLowerCase().replace(/[’]/g, "'");
  if (expect.length === 0) return lay.length === 0;
  return expect.some((word) => new RegExp(`\\b${word.toLowerCase()}`).test(text));
};

// Embedding matcher: a fact matches when a student question is close to any of its planned questions.
const client = new OpenAI();
const cachePath = new URL('out/embeddings.json', import.meta.url);
const cache: Record<string, number[]> = existsSync(cachePath) ? JSON.parse(readFileSync(cachePath, 'utf8')) : {};
let calls = 0;
async function embed(texts: string[]): Promise<number[][]> {
  const missing = [...new Set(texts.filter((text) => !cache[text]))];
  for (let i = 0; i < missing.length; i += 512) {
    const batch = missing.slice(i, i + 512);
    const response = await client.embeddings.create({ model: 'text-embedding-3-small', input: batch });
    calls++;
    response.data.forEach((item, index) => (cache[batch[index]] = item.embedding));
  }
  writeFileSync(cachePath, JSON.stringify(cache));
  return texts.map((text) => cache[text]);
}
const cosine = (a: number[], b: number[]) => a.reduce((sum, value, i) => sum + value * b[i], 0);

// Standard history topics as questions only (no facts). A topic the case doesn't cover becomes a "not in case"
// anchor, so e.g. an alcohol question lands on the fallback instead of the nearest real fact (smoking).
const historyTopics: Record<string, string[]> = {
  allergies: ['Do you have any allergies?', 'Are you allergic to any medicines?', 'Any reactions to drugs or food?'],
  alcohol: ['Do you drink alcohol?', 'How much alcohol do you drink?', 'Do you drink beer or wine?'],
  drugs: ['Do you use any recreational drugs?', 'Have you ever taken drugs?'],
  family: ['Does anything run in your family?', 'Any illnesses in your parents or siblings?'],
  sleep: ['How are you sleeping?', 'Any trouble sleeping at night?'],
  appetite: ['How is your appetite?', 'Have you lost any weight?'],
  pastHistory: ['Have you had any illnesses in the past?', 'Any operations or hospital stays?'],
  work: ['What do you do for work?', 'Are you working at the moment?'],
};
const covered = 0.8;
async function anchorsFor(sheet: CaseSheet) {
  const factVectors = (await Promise.all(sheet.facts.map((fact) => embed(fact.triggers)))).flat();
  const anchors: number[][] = [];
  for (const topicQuestions of Object.values(historyTopics)) {
    const vectors = await embed(topicQuestions);
    const isCovered = vectors.some((vector) => factVectors.some((factVector) => cosine(vector, factVector) >= covered));
    if (!isCovered) anchors.push(...vectors);
  }
  return anchors;
}

async function embeddingDecide(sheet: CaseSheet, state: SessionState, text: string, threshold: number, anchors: number[][] = []) {
  const [query] = await embed([text]);
  const anchorScore = Math.max(0, ...anchors.map((vector) => cosine(query, vector)));
  const scored = [];
  for (const fact of sheet.facts) {
    const vectors = await embed(fact.triggers);
    scored.push({ fact, score: Math.max(...vectors.map((vector) => cosine(query, vector))) });
  }
  scored.sort((a, b) => b.score - a.score);
  const top = scored[0].score;
  const matches = top <= anchorScore ? [] : scored.filter(({ score }) => score >= threshold && score >= top - 0.04).slice(0, 2);
  const facts = matches.map(({ fact }) => {
    const told = state.factStages[fact.id] ?? 0;
    let stage = Math.min(told + 1, fact.lay.length);
    if (state.trust < Math.ceil((fact.minTrust ?? 0) * 4) && fact.lay.length === 1) stage = 0;
    return { factId: fact.id, stage, lay: fact.lay[stage - 1] };
  }).filter(({ stage }) => stage > 0);
  return { facts, fallback: facts.length ? null : 'unsure', withheld: [], reasons: [], top };
}

const results: Record<string, unknown> = {};
for (const source of sourceCases()) {
  const generated = asCaseSheet(source, planned(source.id));
  const runs: Record<string, boolean[]> = { 'A today: hand sheet + word overlap': [], 'B planned sheet + word overlap': [], 'C planned sheet + embeddings': [], 'D C + not-in-case anchors': [] };
  const anchors = await anchorsFor(generated);
  let stateD = neutral(generated);
  const misses: string[] = [];
  let stateA = neutral(source), stateB = neutral(generated), stateC = neutral(generated);
  for (const { q, expect } of questions[source.id]) {
    const a = decide(source, stateA, { text: q });
    stateA = applyDecision(stateA, source, a);
    const b = decide(generated, stateB, { text: q });
    stateB = applyDecision(stateB, generated, b);
    const c = await embeddingDecide(generated, stateC, q, Number(process.env.THRESHOLD ?? 0.55));
    stateC = applyDecision(stateC, generated, c);
    const d = await embeddingDecide(generated, stateD, q, Number(process.env.THRESHOLD ?? 0.55), anchors);
    stateD = applyDecision(stateD, generated, d);
    const hits = [a, b, c, d].map((decision) => said(expect, decision.facts.map((fact) => fact.lay)));
    Object.values(runs).forEach((list, index) => list.push(hits[index]));
    misses.push(`${hits.map((hit) => (hit ? '✓' : '·')).join('')}  ${q}  →  D: ${d.facts.map((f) => f.lay).join(' | ') || 'fallback'} (top ${d.top.toFixed(2)})`);
  }
  results[source.id] = Object.fromEntries(Object.entries(runs).map(([name, list]) => [name, `${list.filter(Boolean).length}/${list.length}`]));
  console.log(`\n=== ${source.id}`);
  console.table(results[source.id]);
  console.log(misses.join('\n'));

  const sourceText = JSON.stringify(source.id.startsWith('agentclinic')
    ? JSON.parse(readFileSync(new URL('../../data/cases/agentclinic-medqa-extended.first-ten.jsonl', import.meta.url), 'utf8').split('\n')[0]).OSCE_Examination.Patient_Actor
    : source.facts).replace(/[’]/g, "'").toLowerCase();
  const untraced = planned(source.id).filter((fact) => !sourceText.includes(fact.sourceQuote.replace(/[’]/g, "'").toLowerCase()));
  const diagnosisWords = source.id.startsWith('agentclinic') ? ['myasthenia', 'gravis'] : [];
  const leaks = planned(source.id).flatMap((fact) => fact.stages).filter(({ lay }) => diagnosisWords.some((word) => lay.toLowerCase().includes(word)));
  console.log(`traceability: ${planned(source.id).length - untraced.length}/${planned(source.id).length} source quotes found verbatim`, untraced.map((fact) => `${fact.id}: "${fact.sourceQuote}"`));
  console.log(`diagnosis leaks in lay text: ${leaks.length}`);
}
console.log(`\nembedding API calls this run: ${calls}`);
