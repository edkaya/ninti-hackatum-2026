import type { CaseSheet, Fact } from '@ninti/shared';
import { z } from 'zod';
import { draftProfiles } from './medqa-draft-profiles.js';

const record = z.object({
  OSCE_Examination: z.object({
    Correct_Diagnosis: z.string().trim().min(1),
    Objective_for_Doctor: z.string().trim().min(1),
    Patient_Actor: z.object({ Demographics: z.string().trim().min(1) }),
  }),
});

const openingTriggers = [
  'What brings you in today?',
  'How can I help you today?',
  'What is your main concern?',
  'What is the reason for the visit?',
];

const revision = 'b6fbe22300e99a267a7ac94eaa465ab552eef741';
const dataset = `https://github.com/SamuelSchmidgall/AgentClinic/blob/${revision}/agentclinic_medqa_extended.jsonl`;

function demographics(
  text: string,
): Pick<CaseSheet['doorNote'], 'age' | 'sex'> {
  const age = /\b(\d+)[ -]+(year|month)s?[ -]+old\b/i.exec(text);
  const sex = /\b(female|woman|girl)\b/i.test(text)
    ? 'female'
    : /\b(male|man|boy)\b/i.test(text)
      ? 'male'
      : undefined;
  if (!sex || (!age && !/\bnewborn\b/i.test(text)))
    throw new Error('Unrecognized demographics');
  const years = age
    ? Number(age[1]) / (age[2].toLowerCase() === 'month' ? 12 : 1)
    : 0;
  return { age: years, sex };
}

const sourceRow = (index: number) => draftProfiles[index].row;
const medqaCaseId = (index: number) => `agentclinic-medqa-extended-${String(sourceRow(index)).padStart(3, '0')}`;

export function parseMedqaCases(input: string): CaseSheet[] {
  const rows = input.trim().split(/\r?\n/);
  if (rows.length !== draftProfiles.length)
    throw new Error(`Expected ${draftProfiles.length} MedQA rows`);

  return rows.map((line, index) => {
    const profile = draftProfiles[index];
    const row = sourceRow(index);
    try {
      const { OSCE_Examination: source } = record.parse(JSON.parse(line));
      const id = medqaCaseId(index);
      const facts: Fact[] = [
        {
          id: 'opening.complaint',
          category: 'opening',
          clinical: profile.complaint,
          lay: [profile.opening],
          disclosure: 'opening',
          present: true,
          triggers: openingTriggers,
          checklist: { weight: 1, critical: false },
        },
        ...profile.facts.map(
          ([category, lay, triggers, present = true], factIndex): Fact => ({
            id: `${category}.detail-${factIndex + 1}`,
            category,
            clinical: lay,
            lay: [lay],
            disclosure: 'onTopic',
            present,
            triggers,
            checklist: { weight: 1, critical: false },
          }),
        ),
      ];
      return {
        id,
        version: 1,
        status: 'draft',
        source: {
          kind: 'imported',
          author: 'AgentClinic',
          attribution: [`${dataset}#L${row}`],
        },
        meta: {
          title: profile.complaint,
          learnerLevel: 'clinical',
          difficulty: 1,
          system: profile.system,
          diagnosis: source.Correct_Diagnosis,
          differentials: [],
          learningObjectives: [source.Objective_for_Doctor],
        },
        doorNote: {
          ...demographics(source.Patient_Actor.Demographics),
          name: profile.name,
          setting: 'History-taking consultation',
          reasonForVisit: profile.complaint,
        },
        patient: {
          speaker: profile.mother ? 'mother' : undefined,
          ice: {
            ideas: 'you are unsure',
            concerns: 'you are unsure',
            expectations: 'help understanding what is happening',
          },
        },
        defaults: { personalityId: 'neutral', avatar: profile.avatar },
        facts,
        fallbacks: {
          medicalNotInCase: 'unsure',
          personalNotInCase: 'improviseConsistent',
        },
        communication: { iceToElicit: [], mustAskPatientQuestions: [] },
      };
    } catch (error) {
      throw new Error(`Invalid MedQA record on row ${row}`, { cause: error });
    }
  });
}

/** The patient-actor section of each row by case id: the planner's source. Exam findings and tests are left out. */
export function medqaPatientActors(input: string): Map<string, unknown> {
  return new Map(
    input.trim().split(/\r?\n/).map((line, index) => [
      medqaCaseId(index),
      (JSON.parse(line) as { OSCE_Examination: { Patient_Actor: unknown } }).OSCE_Examination.Patient_Actor,
    ]),
  );
}
