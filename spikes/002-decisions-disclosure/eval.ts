import { readFileSync } from 'node:fs';
import OpenAI from 'openai';
import type { CaseSheet, MatchScores, SessionState } from '@ninti/shared';
import { FactMatcher } from '../../apps/api/src/engine/matching/fact-matcher.ts';
import { decide } from '../../apps/api/src/gate/decision/decide.ts';
import { applyDecision } from '../../apps/api/src/engine/state/apply-decision.ts';

const client = new OpenAI();
const questions = JSON.parse(readFileSync(new URL('questions.json', import.meta.url), 'utf8'));
const matcher = new FactMatcher({ openaiApiKey: process.env.OPENAI_API_KEY, gate: { matching: 'embeddings', embeddingModel: 'text-embedding-3-small' } } as never);

function caseContext(sheet: CaseSheet): string {
  const facts = sheet.facts.map((fact) =>
    `- ${fact.id} (${fact.subcategory ?? fact.category}${fact.normal ? ', everyday normal answer' : ''}${fact.present ? '' : ', the patient does NOT have this'}): ${fact.lay.join(' / ')}`);
  return `You route a medical student's questions to a simulated patient's case facts in a history-taking exercise.
Patient: ${sheet.doorNote.name}, ${sheet.doorNote.age}, ${sheet.doorNote.sex}. Reason for visit: ${sheet.doorNote.reasonForVisit}.
Case facts (id, topic, what the patient can say):
${facts.join('\n')}

Pick the fact that directly answers the student's latest question, using the conversation so far for follow-ups ("since when?", "does anything help?" refer to the topic just discussed).
Pick "none" when no fact answers it: never pick a fact just because it is about a nearby body part or topic.`;
}

async function decisionsScores(sheet: CaseSheet, history: { q: string; said: string }[], question: string) {
  const started = performance.now();
  const response = await (client as any).decisions.create({
    model: 'gpt-6-luna',
    prompt_cache_key: `case-${sheet.id}`,
    input: [
      { role: 'developer', content: caseContext(sheet) },
      ...history.slice(-4).flatMap(({ q, said }) => [
        { role: 'user', content: q },
        { role: 'assistant', content: said || '(nothing about that)' },
      ]),
      { role: 'user', content: question },
    ],
    questions: [{
      type: 'choice',
      name: 'fact',
      instructions: 'Which case fact answers the latest question?',
      choices: [
        ...sheet.facts.map((fact) => ({ value: fact.id, description: `${fact.subcategory ?? fact.category}: ${fact.lay[0]}` })),
        { value: 'none', description: 'No fact answers this question.' },
      ],
    }],
  });
  const answer = response.answers[0];
  const probabilities = Object.fromEntries(answer.probabilities.map((p: { value: string; probability: number }) => [p.value, p.probability]));
  const scores: MatchScores = { facts: Object.fromEntries(sheet.facts.map((fact) => [fact.id, probabilities[fact.id] ?? 0])), notInCase: probabilities.none ?? 0 };
  return { scores, ms: performance.now() - started, cached: response.usage.input_tokens_details.cached_tokens };
}

const said = (expect: string[], lay: string[]) => {
  const text = lay.join(' ').toLowerCase().replace(/[’]/g, "'");
  return expect.length === 0 ? lay.length === 0 : expect.some((word) => new RegExp(`\\b${word.toLowerCase()}`).test(text));
};

const total = { emb: 0, dec: 0, n: 0, hardEmb: 0, hardDec: 0, hard: 0 };
const latencies: number[] = [];
for (const id of Object.keys(questions).filter((key) => !key.startsWith('_'))) {
  const sheet = JSON.parse(readFileSync(new URL(`../../data/cases/planned/${id}.json`, import.meta.url), 'utf8')) as CaseSheet;
  const index = matcher.prepare(sheet);
  const fresh = () => ({ sessionId: 's', caseId: id, caseVersion: 1, personalityId: 'neutral', avatar: 'Harold', disclosure: { surfaceFirst: false }, turn: 0, trust: 3, mood: 'neutral', factStages: {}, revealed: [], topicsAsked: [] } as SessionState);
  let stateE = fresh(), stateD = fresh();
  const history: { q: string; said: string }[] = [];
  console.log(`\n=== ${id}`);
  for (const { q, expect, hard } of questions[id]) {
    const e = decide(sheet, stateE, { text: q, scores: (await matcher.score(index, [q])) ?? undefined });
    stateE = applyDecision(stateE, sheet, e);
    const { scores, ms, cached } = await decisionsScores(sheet, history, q);
    latencies.push(ms);
    const d = decide(sheet, stateD, { text: q, scores });
    stateD = applyDecision(stateD, sheet, d);
    const dSaid = d.facts.map((fact) => fact.lay);
    history.push({ q, said: dSaid.join(' ') });
    const [okE, okD] = [said(expect, e.facts.map((fact) => fact.lay)), said(expect, dSaid)];
    total.emb += +okE; total.dec += +okD; total.n++;
    if (hard) { total.hardEmb += +okE; total.hardDec += +okD; total.hard++; }
    console.log(`${okE ? '✓' : '·'}${okD ? '✓' : '·'} ${hard ? '[hard] ' : ''}${q} → D: ${dSaid.join(' | ') || 'unsure'}  (${Math.round(ms)}ms${cached ? `, cached ${cached}` : ''})`);
  }
}
latencies.sort((a, b) => a - b);
console.log(`\nembeddings ${total.emb}/${total.n} (hard ${total.hardEmb}/${total.hard}) · decisions ${total.dec}/${total.n} (hard ${total.hardDec}/${total.hard})`);
console.log(`decisions latency p50 ${Math.round(latencies[latencies.length >> 1])}ms, p90 ${Math.round(latencies[Math.floor(latencies.length * 0.9)])}ms, max ${Math.round(latencies.at(-1)!)}ms`);
