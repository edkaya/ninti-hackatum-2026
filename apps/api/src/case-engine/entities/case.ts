import type { AvatarName } from '@ninti/shared';

type SourceHistory = string | string[] | Record<string, unknown>;

export interface Case {
  id: string;
  version: 1;
  status: 'draft';
  source: {
    kind: 'imported';
    dataset: 'agentclinic-medqa-extended';
    revision: string;
    row: number;
  };
  meta: { title: string; diagnosis: string; sourceObjective: string };
  doorNote: {
    age: { value: number; unit: 'years' | 'months' | 'weeks' | 'days' } | null;
    sex: 'female' | 'male' | null;
    reasonForVisit: string | null;
  };
  persona: { speaker: 'patient' | 'caregiver' | 'review'; avatar?: AvatarName };
  facts: {
    id: string;
    category: 'hpi';
    clinical: string;
    lay: string[];
    triggers: string[];
  }[];
  fallbacks: { medicalNotInCase: 'unsure' };
  sourceEvidence: {
    demographics: string;
    history?: string;
    pastMedicalHistory?: SourceHistory;
    socialHistory?: SourceHistory;
    reviewOfSystems?: SourceHistory;
    familyHistory?: SourceHistory;
    medications?: SourceHistory;
    currentMedications?: SourceHistory;
    drugHistory?: SourceHistory;
    examination?: Record<string, unknown>;
    testResults?: Record<string, unknown>;
  };
}
