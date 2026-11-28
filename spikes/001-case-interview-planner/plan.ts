import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import OpenAI from 'openai';
import { brief, sourceCases } from './briefs.ts';

const model = process.env.PLANNER_MODEL ?? 'gpt-5.5';
const out = (caseId: string) => new URL(`out/${caseId}.sheet.json`, import.meta.url);

const string = { type: 'string' };
const schema = {
  type: 'object',
  additionalProperties: false,
  required: ['facts', 'patientView', 'ownQuestion'],
  properties: {
    facts: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['id', 'sourceQuote', 'category', 'present', 'topic', 'disclosure', 'stages', 'minTrust', 'key', 'questions'],
        properties: {
          id: string,
          sourceQuote: { type: 'string', description: 'Verbatim span of the source this fact comes from.' },
          category: { type: 'string', enum: ['opening', 'hpi', 'pmh', 'medication', 'allergy', 'family', 'social', 'ros', 'ice'] },
          present: { type: 'boolean', description: 'false for a pertinent negative the source states.' },
          topic: string,
          disclosure: { type: 'string', enum: ['volunteer', 'onTopic', 'onlyIfAsked'] },
          stages: {
            type: 'array',
            items: {
              type: 'object',
              additionalProperties: false,
              required: ['lay', 'unlock'],
              properties: {
                lay: { type: 'string', description: 'What the patient says, first person, everyday words.' },
                unlock: { type: 'string', enum: ['matchingQuestion', 'followUp', 'specificQuestion', 'trust'] },
              },
            },
          },
          minTrust: { type: 'number', description: '0 if not sensitive; 0.25–1 for details a patient only shares after rapport.' },
          key: { type: 'boolean', description: 'A fact the student must find for this diagnosis.' },
          questions: { type: 'array', items: string, description: '12–16 varied student phrasings that should reach this fact.' },
        },
      },
    },
    patientView: {
      type: 'object',
      additionalProperties: false,
      required: ['ideas', 'concerns', 'expectations'],
      properties: { ideas: string, concerns: string, expectations: string },
    },
    ownQuestion: { type: 'string', description: 'One worry the patient raises herself, or empty.' },
  },
};

const instructions = `You turn a case brief for a simulated patient into an interview sheet for a history-taking exercise.
The sheet drives a deterministic disclosure gate: it decides which question reveals which fact, and how much.

Rules:
- Use ONLY information in the brief. Never add symptoms, numbers, history, medication, habits or findings that the brief does not state. Every fact quotes its source verbatim in sourceQuote.
- Ignore physical examination findings and test results: the patient cannot report them.
- Split compound statements into separate facts (one idea each). Keep pertinent negatives the brief states (present: false).
- "lay" is what the patient would actually say: first person, everyday words, no medical jargon, never the diagnosis or a diagnostic hint.
- Stages: the first stage is the surface answer to a matching question; later stages add detail on follow-up or a specific question, as real patients do. Use 1 stage for simple facts, 2–3 where the brief has detail (onset, amount, duration, adherence).
- disclosure: "volunteer" for the main complaint, "onTopic" for things said once the topic comes up, "onlyIfAsked" for details a patient would not offer.
- minTrust > 0 only for socially sensitive details (amount smoked or drunk, missed medication, drugs, sexual history).
- key: true for facts that tell this diagnosis apart from look-alikes.
- questions: 12–16 different ways a medical student might ask that should reach this fact: open and closed, lay and clinical wording, indirect routes ("how are you sleeping" → tiredness), and follow-ups ("since when", "how many"). Do not reuse the exact same wording across facts.
- patientView: the patient's own ideas, concerns and expectations, consistent with the brief; if the brief gives none, keep them vague ("not sure what it is") and never name or hint at the diagnosis.`;

function sourceFor(caseId: string) {
  const sheet = sourceCases().find((item) => item.id === caseId)!;
  if (!caseId.startsWith('agentclinic')) return brief(sheet);
  const row = JSON.parse(readFileSync(new URL('../../data/cases/agentclinic-medqa-extended.first-ten.jsonl', import.meta.url), 'utf8').split('\n')[0]);
  return {
    caseId,
    doorNote: sheet.doorNote,
    hiddenDiagnosis: row.OSCE_Examination.Correct_Diagnosis,
    patientActor: row.OSCE_Examination.Patient_Actor,
  };
}

const client = new OpenAI();
for (const caseId of ['avelios-fatigue', 'agentclinic-medqa-extended-001']) {
  if (existsSync(out(caseId))) {
    console.log(`${caseId}: cached`);
    continue;
  }
  const started = performance.now();
  const response = await client.responses.create({
    model,
    reasoning: { effort: 'medium' },
    instructions,
    input: JSON.stringify(sourceFor(caseId), null, 1),
    text: { format: { type: 'json_schema', name: 'interview_sheet', strict: true, schema } },
  });
  const seconds = ((performance.now() - started) / 1000).toFixed(1);
  writeFileSync(out(caseId), JSON.stringify({ model, seconds, usage: response.usage, sheet: JSON.parse(response.output_text) }, null, 2));
  console.log(`${caseId}: ${seconds}s, ${JSON.stringify(response.usage)}`);
}
