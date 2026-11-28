import { randomUUID } from 'node:crypto';
import type { CaseHistory, CaseSheet, CreateCaseRequest, Fact, FactCategory } from '@ninti/shared';

type Section = Exclude<keyof CaseHistory, 'patientView'>;

// One fact per filled section, so the case works by word overlap until the planner replaces it (about 40 s).
const sections: Record<Section, { id: string; category: FactCategory; present?: false; triggers: string[] }> = {
  presentingComplaint: { id: 'hpi.presenting-complaint', category: 'hpi', triggers: ['When did it start?', 'How has it changed?', 'What makes it better or worse?', 'Tell me more about it.'] },
  otherSymptoms: { id: 'hpi.other-symptoms', category: 'hpi', triggers: ['Have you noticed anything else?', 'Any other symptoms?'] },
  pastMedicalHistory: { id: 'pmh.history', category: 'pmh', triggers: ['Have you had any illnesses in the past?', 'Any operations or hospital stays?'] },
  medications: { id: 'medication.current', category: 'medication', triggers: ['Are you taking any medication?', 'Do you take any tablets?'] },
  allergies: { id: 'allergy.known', category: 'allergy', triggers: ['Do you have any allergies?'] },
  socialHistory: { id: 'social.history', category: 'social', triggers: ['Do you smoke?', 'Do you drink alcohol?', 'What do you do for work?', 'Who is at home with you?'] },
  familyHistory: { id: 'family.history', category: 'family', triggers: ['Does anything run in your family?'] },
  doesNotHave: { id: 'ros.negatives', category: 'ros', present: false, triggers: ['Any other problems?'] },
};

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
    triggers: ['What brings you in today?', 'How can I help you?', 'What is your main concern?'],
    checklist: { weight: 1, critical: false },
  };
  const facts = (Object.keys(sections) as Section[]).flatMap((key): Fact[] => {
    const text = input.history[key]?.trim();
    if (!text) return [];
    const { id, category, present, triggers } = sections[key];
    return [{ id, category, clinical: text, lay: [text], disclosure: 'onTopic', present: present ?? true, triggers, checklist: { weight: 1, critical: false } }];
  });
  const view = input.history.patientView?.trim();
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
      ...(view ? { notes: `Patient view: ${view}` } : {}),
    },
    doorNote: { name, age: input.age, sex: input.sex, reasonForVisit, setting: 'History-taking consultation' },
    // The planner turns the teacher's free-text view into ideas, concerns and expectations.
    patient: { ice: { ideas: 'you are unsure', concerns: 'you are unsure', expectations: 'help understanding what is happening' } },
    defaults: { personalityId: input.personalityId ?? 'neutral', avatar: input.avatar },
    facts: [opening, ...facts],
    fallbacks: { medicalNotInCase: 'unsure', personalNotInCase: 'improviseConsistent' },
    communication: { iceToElicit: [], mustAskPatientQuestions: [] },
  };
}
