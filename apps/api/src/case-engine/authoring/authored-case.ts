import { randomUUID } from 'node:crypto';
import type { CaseSheet, CreateCaseRequest, Fact } from '@ninti/shared';

export function authoredCase(input: CreateCaseRequest): CaseSheet {
  const name = input.name.trim();
  const reasonForVisit = input.reasonForVisit.trim();
  const opening: Fact = {
    id: 'opening.complaint',
    category: 'opening',
    clinical: reasonForVisit,
    lay: [reasonForVisit],
    disclosure: 'opening',
    present: true,
    triggers: [
      'What brings you in today?',
      'How can I help you?',
      'What is your main concern?',
    ],
    checklist: { weight: 1, critical: false },
  };
  return {
    id: `created-${randomUUID()}`,
    version: 1,
    status: 'draft',
    source: { kind: 'handwritten', author: 'Case creator' },
    meta: {
      title: reasonForVisit,
      learnerLevel: 'clinical',
      difficulty: 1,
      system: 'general',
      diagnosis: input.diagnosis.trim(),
      differentials: [],
      learningObjectives: [],
    },
    doorNote: {
      name,
      age: input.age,
      sex: input.sex,
      reasonForVisit,
      setting: 'History-taking consultation',
    },
    personas: [
      {
        id: 'default',
        personality: 'neutral',
        speech: 'normal',
        recall: 'clear',
        affect: 'Speak calmly and plainly',
        avatar: input.avatar,
        ice: {
          ideas: 'you are unsure',
          concerns: 'you are unsure',
          expectations: 'help understanding what is happening',
        },
      },
    ],
    facts: [
      opening,
      ...input.symptoms.map(({ answer, triggers }, index): Fact => ({
        id: `hpi.symptom-${index + 1}`,
        category: 'hpi',
        clinical: answer.trim(),
        lay: [answer.trim()],
        disclosure: 'onTopic',
        present: true,
        triggers: [...new Set(triggers.map((trigger) => trigger.trim()))],
        checklist: { weight: 1, critical: false },
      })),
    ],
    fallbacks: {
      medicalNotInCase: 'unsure',
      personalNotInCase: 'improviseConsistent',
    },
    communication: { iceToElicit: [], mustAskPatientQuestions: [] },
  };
}
