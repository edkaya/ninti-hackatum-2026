// Draft contract (docs/plans/0009-case-personality-avatar.md).
export type PersonalityId = 'neutral' | 'anxious' | 'downplaying' | 'chatty' | 'reserved' | 'irritable' | 'distrustful';

/** Browser-safe description of a personality the student can choose. */
export interface PersonalitySummary {
  id: PersonalityId;
  label: string;
  description: string;
}
