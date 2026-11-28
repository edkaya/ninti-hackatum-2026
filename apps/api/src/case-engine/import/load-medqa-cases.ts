import { readFileSync } from 'node:fs';
import type { Case } from '../entities/case.js';
import { parseMedqaJsonl } from './medqa-parser.js';

const seedDirectory = new URL('../../../../../data/cases/', import.meta.url);
const revision = 'b6fbe22300e99a267a7ac94eaa465ab552eef741';

// The original primary symptom can include findings from examination.
const previews = [
  {
    reason: 'Double vision',
    persona: { speaker: 'patient', avatar: 'Nicole' },
  },
  {
    reason: 'Difficulty walking',
    persona: { speaker: 'patient', avatar: 'Nicole' },
  },
  {
    reason: 'Feeding difficulties',
    persona: { speaker: 'caregiver', avatar: 'Jane' },
  },
  {
    reason: 'Fatigue and abdominal pain',
    persona: { speaker: 'patient', avatar: 'Harold' },
  },
  {
    reason: 'Fever and side pain',
    persona: { speaker: 'patient', avatar: 'Angela' },
  },
  { reason: 'Knee pain', persona: { speaker: 'patient', avatar: 'Jane' } },
  { reason: 'Fainting', persona: { speaker: 'patient', avatar: 'Harold' } },
  {
    reason: 'Newborn assessment',
    persona: { speaker: 'caregiver', avatar: 'Jane' },
  },
  { reason: 'Breast lump', persona: { speaker: 'patient', avatar: 'Nicole' } },
  {
    reason: 'Lower abdominal tenderness after delivery',
    persona: { speaker: 'patient', avatar: 'Jane' },
  },
] satisfies { reason: string; persona: Case['persona'] }[];

export function loadMedqaCases(): Case[] {
  const input = readFileSync(
    new URL('agentclinic-medqa-extended.first-ten.jsonl', seedDirectory),
    'utf8',
  );
  const cases = parseMedqaJsonl(input, revision);
  if (cases.length !== previews.length)
    throw new Error('Unexpected number of AgentClinic seed cases.');

  return cases.map((entry, index) => {
    const preview = previews[index];
    return {
      ...entry,
      meta: { ...entry.meta, title: preview.reason },
      doorNote: { ...entry.doorNote, reasonForVisit: preview.reason },
      persona: preview.persona,
    };
  });
}
