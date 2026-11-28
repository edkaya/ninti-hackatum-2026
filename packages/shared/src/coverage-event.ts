/** History areas the interview panel tracks. Derived from the facts the patient revealed, never from what is left. */
export type CoverageAreaId = 'complaint' | 'symptoms' | 'other' | 'history' | 'medication' | 'lifestyle' | 'family' | 'worries';

/** asked: the patient answered something in this area; followedUp: the student came back for more. */
export type CoverageState = 'notYet' | 'asked' | 'followedUp';

export interface CoverageEvent {
  type: 'coverage';
  areas: Record<CoverageAreaId, CoverageState>;
}
