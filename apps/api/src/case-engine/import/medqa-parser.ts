import { z } from 'zod';
import type { Case } from '../entities/case.js';

const text = z.string().trim().min(1);
const history = z.union([
  text,
  z.array(text),
  z.record(z.string(), z.unknown()),
]);
const sourceRecord = z.object({
  OSCE_Examination: z.object({
    Objective_for_Doctor: text,
    Correct_Diagnosis: text,
    Patient_Actor: z.object({
      Demographics: text,
      History: text.optional(),
      Symptoms: z.object({
        Primary_Symptom: text.optional(),
        Secondary_Symptoms: z.array(text).optional(),
      }),
      Past_Medical_History: history.optional(),
      Social_History: history.optional(),
      Review_of_Systems: history.optional(),
      Family_History: history.optional(),
      Medications: history.optional(),
      Current_Medications: history.optional(),
      Drug_History: history.optional(),
    }),
    Physical_Examination_Findings: z.record(z.string(), z.unknown()).optional(),
    Test_Results: z.record(z.string(), z.unknown()).optional(),
  }),
});

const units = {
  year: 'years',
  month: 'months',
  week: 'weeks',
  day: 'days',
} as const;

function parseDemographics(
  demographics: string,
): Pick<Case['doorNote'], 'age' | 'sex'> {
  const ageMatch = /\b(\d+)[ -]+(year|month|week|day)s?(?:[ -]+old)?\b/i.exec(
    demographics,
  );
  const gender = /\b(female|woman|girl|male|man|boy)\b/i
    .exec(demographics)?.[1]
    ?.toLowerCase();
  const sex = gender
    ? /^(female|woman|girl)$/.test(gender)
      ? 'female'
      : 'male'
    : null;
  const unit = ageMatch?.[2]?.toLowerCase() as keyof typeof units | undefined;
  const age =
    ageMatch && unit ? { value: Number(ageMatch[1]), unit: units[unit] } : null;
  return { age, sex };
}

function parseCase(line: string, row: number, revision: string): Case {
  const { OSCE_Examination: exam } = sourceRecord.parse(JSON.parse(line));
  const patient = exam.Patient_Actor;
  const { age, sex } = parseDemographics(patient.Demographics);
  const primary = patient.Symptoms.Primary_Symptom;
  const symptoms = patient.Symptoms.Secondary_Symptoms ?? [];
  const uniqueSymptoms = new Map<string, string>();
  for (const symptom of primary ? [primary, ...symptoms] : symptoms) {
    const key = symptom.toLowerCase();
    if (!uniqueSymptoms.has(key)) uniqueSymptoms.set(key, symptom);
  }

  return {
    id: `agentclinic-medqa-extended-${String(row).padStart(3, '0')}`,
    version: 1,
    status: 'draft',
    source: {
      kind: 'imported',
      dataset: 'agentclinic-medqa-extended',
      revision,
      row,
    },
    meta: {
      title: primary ?? `Case ${row}`,
      diagnosis: exam.Correct_Diagnosis,
      sourceObjective: exam.Objective_for_Doctor,
    },
    doorNote: { age, sex, reasonForVisit: primary ?? null },
    persona: {
      speaker: age?.unit === 'years' && age.value >= 18 ? 'patient' : 'review',
    },
    facts: [...uniqueSymptoms.values()].map((clinical, index) => ({
      id: `hpi.symptom-${index + 1}`,
      category: 'hpi',
      clinical,
      lay: [],
      triggers: [],
    })),
    fallbacks: { medicalNotInCase: 'unsure' },
    sourceEvidence: {
      demographics: patient.Demographics,
      history: patient.History,
      pastMedicalHistory: patient.Past_Medical_History,
      socialHistory: patient.Social_History,
      reviewOfSystems: patient.Review_of_Systems,
      familyHistory: patient.Family_History,
      medications: patient.Medications,
      currentMedications: patient.Current_Medications,
      drugHistory: patient.Drug_History,
      examination: exam.Physical_Examination_Findings,
      testResults: exam.Test_Results,
    },
  };
}

export function parseMedqaJsonl(input: string, revision: string): Case[] {
  return input.split(/\r?\n/).flatMap((line, index) => {
    if (!line.trim()) return [];
    try {
      return [parseCase(line, index + 1, revision)];
    } catch (error) {
      throw new Error(`Invalid AgentClinic record on line ${index + 1}`, {
        cause: error,
      });
    }
  });
}
