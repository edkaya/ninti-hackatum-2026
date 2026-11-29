import type { CoverageAreaId, CoverageState, FactCategory, StudentSignal } from '@ninti/shared';

const areaOf: Record<FactCategory, CoverageAreaId> = {
  opening: 'complaint',
  hpi: 'symptoms',
  ros: 'other',
  pmh: 'history',
  medication: 'medication',
  allergy: 'medication',
  social: 'lifestyle',
  family: 'family',
  ice: 'worries',
};

export const coverageAreas: CoverageAreaId[] = ['complaint', 'symptoms', 'other', 'history', 'medication', 'lifestyle', 'family', 'worries'];

export function areaForCategory(category: FactCategory): CoverageAreaId {
  return areaOf[category];
}

/** Pure: how often each area was answered → what the student sees (never how much is left). */
export function coverageStates(counts: Partial<Record<CoverageAreaId, number>>): Record<CoverageAreaId, CoverageState> {
  return Object.fromEntries(
    coverageAreas.map((area) => {
      const count = counts[area] ?? 0;
      return [area, count === 0 ? 'notYet' : count === 1 ? 'asked' : 'followedUp'];
    }),
  ) as Record<CoverageAreaId, CoverageState>;
}

// Live cues, most useful first. Open questions are only tallied for the review: almost every question is one, so a
// live cue for them was noise.
const cuePriority: StudentSignal[] = ['judgemental', 'interrupted', 'jargon', 'stacked', 'empathy'];

/** The turn's signals, most useful first. */
export function sortCues(signals: StudentSignal[]): StudentSignal[] {
  return cuePriority.filter((signal) => signals.includes(signal));
}

export function cueFor(signals: StudentSignal[]): StudentSignal | null {
  return cuePriority.find((signal) => signals.includes(signal)) ?? null;
}

export function emptyTally(): Record<StudentSignal, number> {
  return { 'open-question': 0, empathy: 0, summary: 0, jargon: 0, judgemental: 0, stacked: 0, interrupted: 0 };
}
