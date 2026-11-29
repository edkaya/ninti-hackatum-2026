import type { CoverageAreaId, CoverageState, FactCategory, StudentSignal } from '@ninti/shared';

/** The history areas the interview panel and the review show, in interview order. */
export const coverageAreas: { id: CoverageAreaId; label: string; prompt: string }[] = [
  { id: 'complaint', label: 'Main complaint', prompt: 'What brought you in today?' },
  { id: 'symptoms', label: 'Symptom details', prompt: 'When did it start, and how has it changed?' },
  { id: 'other', label: 'Other symptoms', prompt: 'Have you noticed anything else that’s different?' },
  { id: 'history', label: 'Past illnesses', prompt: 'Have you had any illnesses, operations or hospital stays before?' },
  { id: 'medication', label: 'Medication & allergies', prompt: 'What medicines do you take, and do you have any allergies?' },
  { id: 'lifestyle', label: 'Lifestyle', prompt: 'Do you smoke or drink? What do you do for work?' },
  { id: 'family', label: 'Family history', prompt: 'Does anything run in your family?' },
  { id: 'worries', label: 'Worries & wishes', prompt: 'What do you think is going on? What worries you most?' },
];

/** Same mapping as the server's coverage: which history area a fact's category belongs to. */
export const areaOfCategory: Record<FactCategory, CoverageAreaId> = {
  opening: 'complaint', hpi: 'symptoms', ros: 'other', pmh: 'history', medication: 'medication',
  allergy: 'medication', social: 'lifestyle', family: 'family', ice: 'worries',
};

export const noCoverage: Record<CoverageAreaId, CoverageState> = {
  complaint: 'notYet', symptoms: 'notYet', other: 'notYet', history: 'notYet',
  medication: 'notYet', lifestyle: 'notYet', family: 'notYet', worries: 'notYet',
};

export const noTally: Record<StudentSignal, number> = { 'open-question': 0, empathy: 0, summary: 0, jargon: 0, judgemental: 0, stacked: 0, interrupted: 0 };

/** How each signal is shown: a chip, a one-line tip, and whether it is one to keep or to watch. */
export const signalCopy: Record<StudentSignal, { chip: string; tip: string; watch: boolean }> = {
  empathy: { chip: 'Empathy', tip: 'Acknowledging feelings builds trust; patients share more.', watch: false },
  jargon: { chip: 'Jargon', tip: 'Use everyday words, or explain the term.', watch: true },
  judgemental: { chip: 'Judgemental', tip: 'Blame or doubt makes patients hold back; ask neutrally.', watch: true },
  interrupted: { chip: 'Interrupted', tip: 'Let the patient finish; their next sentence is often the important one.', watch: true },
  stacked: { chip: 'Stacked questions', tip: 'Ask one question at a time; patients answer only the last part.', watch: true },
  summary: { chip: 'Summary', tip: 'Summarising shows you listened and invites corrections.', watch: false },
  'open-question': { chip: 'Open questions', tip: 'Open questions let the patient tell their story.', watch: false },
};

/** Behaviours tracked live in the panel. */
export const liveSignals: StudentSignal[] = ['empathy', 'jargon', 'judgemental', 'interrupted', 'stacked'];

/** The review adds open questions, counted silently during the interview. */
export const signalOrder: StudentSignal[] = ['empathy', 'open-question', 'jargon', 'judgemental', 'interrupted', 'stacked'];
