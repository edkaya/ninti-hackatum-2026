/**
 * What the patient knows, as a teacher writes it in "Build a patient". An overview only: the interview planner turns it
 * into staged facts with phrasings. Each field is plain text; only the presenting complaint is required.
 */
export interface CaseHistory {
  /** Onset, course, what makes it better or worse. */
  presentingComplaint: string;
  otherSymptoms?: string;
  pastMedicalHistory?: string;
  medications?: string;
  allergies?: string;
  /** Smoking, alcohol, work, home. */
  socialHistory?: string;
  familyHistory?: string;
  /** Things the patient does not have (pertinent negatives). */
  doesNotHave?: string;
  /** The patient's own ideas, concerns and expectations, if the teacher wants specific ones. */
  patientView?: string;
}
