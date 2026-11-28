// Draft contract proposed in docs/modules/case-engine.md; may change until Case Engine and Patient Engine agree.
import type { AvatarName } from './avatar-name.js';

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
  triggers: string[];
  checklist: { weight: 1 | 2 | 3; critical: boolean; acceptedPhrasings?: string[] };
  codes?: { snomed?: string; icd11?: string; rxcui?: string };
}

export type Personality = 'neutral' | 'anxious' | 'downplaying' | 'chatty' | 'reserved' | 'irritable' | 'distrustful';

export interface Persona {
  id: string;
  personality: Personality;
  speech: 'terse' | 'normal' | 'verbose';
  recall: 'clear' | 'vague';
  affect: string;
  /** The 3D avatar shown for this patient; its voice is used unless `voice` is set. */
  avatar?: AvatarName;
  speaker?: 'mother';
  /** Explicit OpenAI voice; otherwise derived from the avatar's gender and age. */
  voice?: string;
  ice: { ideas: string; concerns: string; expectations: string };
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
  personas: Persona[];
  facts: Fact[];
  fallbacks: Fallbacks;
  communication: { iceToElicit: string[]; mustAskPatientQuestions: string[] };
}
