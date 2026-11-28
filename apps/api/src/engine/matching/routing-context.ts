import type { CaseSheet } from '@ninti/shared';

export interface RoutedTurn {
  student: string;
  patientSaid: string;
}

/** The router's view of the case: everything, including the diagnosis. It runs server-side; the voice model never sees it. */
export function routingInstructions(caseSheet: CaseSheet): string {
  const facts = caseSheet.facts.map((fact) => {
    const notes = [
      fact.subcategory ?? fact.category,
      fact.present ? '' : 'the patient does NOT have this',
      fact.minTrust ? 'sensitive' : '',
    ];
    const stages = fact.lay.map((line, index) => `${index + 1}) ${line}`).join(' ');
    return `- ${fact.id} (${notes.filter(Boolean).join(', ')}): ${stages}`;
  });
  const { name, age, sex, reasonForVisit } = caseSheet.doorNote;
  const { ideas, concerns, expectations } = caseSheet.patient.ice;
  return `You are the judgement behind a simulated patient in a history-taking exercise for medical students.
Patient: ${name}, ${age}, ${sex}. Reason for visit: ${reasonForVisit}. Hidden diagnosis (never revealed): ${caseSheet.meta.diagnosis}.
The patient's own view: thinks it is ${ideas}; concern: ${concerns}; hopes for ${expectations}.
Case facts (id, topic, what the patient says in steps from vague to full):
${facts.join('\n')}

For the student's latest message decide, like a real patient would:
- answer: the fact that answers it. Use the conversation for follow-ups ("since when?", "does anything help?" mean the topic just discussed). For open or broad questions ("anything else?", "tell me more", "any pain or physical problems?") pick the most relevant fact not told yet, as a real patient would mention their main trouble.
  "own_view" whenever they ask what the patient thinks it is, whether they have any idea, what worries or concerns them, what they hope for, or how it affects their daily life, even if the patient's view is vague.
  "normal" when they ask about an everyday topic no fact covers and a normal answer cannot mislead about the diagnosis or conditions a student would consider alongside it (e.g. sleep or allergies for a knee injury).
  "none" when no fact covers it and a normal answer could mislead, or it is small talk or not a question about the patient.
- depth: "all" when the question is specific and well aimed at the detail (e.g. "how many cigarettes a day?"), "next" otherwise. Patients open up step by step.
- the student's manner: empathy, judgement, jargon, summarising.`;
}

/** The last few turns as conversation, then the student's question (with the voice model's reading when it differs). */
export function routingConversation(history: RoutedTurn[], student: string, heardAs?: string, told: string[] = []) {
  const question = heardAs && heardAs.trim() && heardAs.trim() !== student.trim() ? `${student}\n(heard as: ${heardAs})` : student;
  return [
    // After the cached case prefix, so the cache still hits.
    ...(told.length ? [{ role: 'developer' as const, content: `Already told the student: ${told.join(', ')}.` }] : []),
    ...history.flatMap(({ student: asked, patientSaid }) => [
      { role: 'user' as const, content: asked },
      { role: 'assistant' as const, content: patientSaid || '(nothing specific)' },
    ]),
    { role: 'user' as const, content: question },
  ];
}

export function routingChoices(caseSheet: CaseSheet) {
  return [
    ...caseSheet.facts.map((fact) => ({ value: fact.id, description: `${fact.subcategory ?? fact.category}: ${fact.lay[0]}` })),
    { value: 'own_view', description: 'The patient’s own view: what they think is going on, their worries, their hopes.' },
    { value: 'normal', description: 'Everyday topic not in the case where a normal answer is safe.' },
    { value: 'none', description: 'Nothing to reveal: not covered and a normal answer could mislead, or not a question about the patient.' },
  ];
}
