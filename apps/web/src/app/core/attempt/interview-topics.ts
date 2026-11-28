export const interviewTopics = [
  { id: 'opening', label: 'Opening and main concern', prompt: 'What brought you in today?' },
  { id: 'symptoms', label: 'Symptom history', prompt: 'When did you first notice it, and how has it changed?' },
  { id: 'history', label: 'Past medical history', prompt: 'Have you had any previous illnesses, operations, or hospital stays?' },
  { id: 'medication', label: 'Medications and allergies', prompt: 'What medicines do you take, and do you have any allergies?' },
  { id: 'family', label: 'Family and social history', prompt: 'Is there any family history you think is relevant? How are things at home or work?' },
  { id: 'impact', label: 'Daily impact and concerns', prompt: 'How has this affected your day-to-day life? What concerns you most?' },
  { id: 'closing', label: 'Summary and closing', prompt: 'Could I check that I understood you correctly? Is there anything else you’d like to add?' },
] as const;

export type InterviewTopicId = (typeof interviewTopics)[number]['id'];
