import type { CaseSheet } from '@ninti/shared';

const genericView = 'you are unsure';

/**
 * The general overview the planner reads: the door note, what the patient knows (raw MedQA patient section or the
 * case's facts) and the hidden diagnosis, only so the planner can keep it out of the patient's words.
 */
export function caseBrief(sheet: CaseSheet, patientActor?: unknown) {
  const ownView = sheet.patient.ice.ideas !== genericView ? sheet.patient.ice : undefined;
  return {
    doorNote: sheet.doorNote,
    speaker: sheet.patient.speaker === 'mother' ? 'the mother, speaking for her infant' : 'the patient',
    hiddenDiagnosis: sheet.meta.diagnosis,
    patientView: ownView ?? (sheet.meta.notes?.startsWith('Patient view: ') ? sheet.meta.notes.slice(14) : null),
    patientAsks: sheet.communication.mustAskPatientQuestions,
    patient: patientActor ?? sheet.facts.map((fact) => ({
      id: fact.id,
      category: fact.category,
      present: fact.present,
      statement: fact.clinical,
      patientWords: fact.lay,
    })),
  };
}
