// Draft contract proposed in docs/modules/case-engine.md; may change until Case Engine and Patient Engine agree.
import type { AvatarName } from './avatar-name.js';
import type { PersonalityId } from './personality.js';

export type FactCategory = 'opening' | 'hpi' | 'pmh' | 'medication' | 'allergy' | 'family' | 'social' | 'ros' | 'ice';

/** ASPE disclosure tiers A–D. */
export type Disclosure = 'opening' | 'volunteer' | 'onTopic' | 'onlyIfAsked';

export interface Fact {
  id: string;
  category: FactCategory;
  subcategory?: string;
  clinical: string;
  /** What the patient says, one entry per disclosure stage. */
  lay: string[];
  disclosure: Disclosure;
  /** 0–1; facts the patient only shares after rapport. */
  minTrust?: number;
  /** False marks a pertinent negative. */
  present: boolean;
  /**
   * A safe normal answer the planner added for a topic unrelated to the diagnosis and its look-alikes ("I sleep fine").
   * Not part of the clinical picture: feedback and checklists skip it.
   */
  normal?: boolean;
  triggers: string[];
  checklist: { weight: 1 | 2 | 3; critical: boolean; acceptedPhrasings?: string[] };
  codes?: { snomed?: string; icd11?: string; rxcui?: string };
}

/** The patient's own view of the illness (ICE). It comes from the case; personality only colours how it's said. */
export interface PatientView {
  ideas: string;
  concerns: string;
  expectations: string;
}

export interface Fallbacks {
  medicalNotInCase: 'negative' | 'unsure';
  personalNotInCase: 'improviseConsistent';
  perCategory?: Partial<Record<FactCategory, string>>;
}

export interface DoorNote {
  name: string;
  age: number;
  sex: 'female' | 'male';
  setting: string;
  reasonForVisit: string;
  vitals?: Record<string, string>;
}

export interface CaseSheet {
  id: string;
  version: number;
  status: 'draft' | 'validated' | 'published';
  source: { kind: 'handwritten' | 'generated' | 'imported'; author: string; attribution?: string[] };
  meta: {
    title: string;
    learnerLevel: 'preclinical' | 'clinical';
    difficulty: 1 | 2 | 3;
    system: string;
    diagnosis: string;
    differentials: string[];
    learningObjectives: string[];
    notes?: string;
  };
  doorNote: DoorNote;
  /** Who answers the student: the patient, or a mother speaking for an infant. */
  patient: { speaker?: 'mother'; ice: PatientView };
  /** Starting choices for the door note; the student can change both. */
  defaults: { personalityId: PersonalityId; avatar: AvatarName };
  facts: Fact[];
  fallbacks: Fallbacks;
  communication: { iceToElicit: string[]; mustAskPatientQuestions: string[] };
}
