export type ScoreTone = 'low' | 'mid' | 'high';

/** Thirds of the maximum: up to a third is low (red), up to two thirds mid (orange), above that high (green). */
export function scoreTone(value: number, max: number): ScoreTone {
  if (max <= 0 || value * 3 <= max) return 'low';
  return value * 3 <= max * 2 ? 'mid' : 'high';
}
