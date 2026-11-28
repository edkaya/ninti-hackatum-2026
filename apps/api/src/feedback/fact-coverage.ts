import type { InterviewFeedback } from '@ninti/shared';
import type { FeedbackEvidence } from './feedback-evidence.js';

export function factCoverage({
  caseSheet,
  decisions,
}: FeedbackEvidence): Pick<InterviewFeedback, 'coverage' | 'facts'> {
  const stages = new Map<string, Map<number, string>>();
  const withheld = new Set<string>();
  for (const { decision } of decisions) {
    for (const id of decision.withheld) withheld.add(id);
    for (const { factId, stage, lay } of decision.facts) {
      const released = stages.get(factId) ?? new Map<number, string>();
      released.set(stage, lay);
      stages.set(factId, released);
    }
  }

  let totalWeight = 0;
  let earnedWeight = 0;
  const facts = caseSheet.facts
    .filter((fact) => !fact.normal)
    .map((fact): InterviewFeedback['facts'][number] => {
      const released = [...(stages.get(fact.id)?.values() ?? [])];
      const remaining = fact.lay.filter(
        (_, index) => !stages.get(fact.id)?.has(index + 1),
      );
      const status =
        released.length === 0
          ? 'hidden'
          : remaining.length
            ? 'partial'
            : 'revealed';
      totalWeight += fact.checklist.weight;
      if (fact.lay.length)
        earnedWeight +=
          (fact.checklist.weight * (fact.lay.length - remaining.length)) /
          fact.lay.length;
      return {
        id: fact.id,
        category: fact.category,
        text: fact.clinical,
        status,
        released,
        remaining,
        askedButWithheld: withheld.has(fact.id),
        critical: fact.checklist.critical,
        suggestedQuestion: status !== 'revealed' ? fact.triggers[0] : undefined,
      };
    });
  return {
    facts,
    coverage: {
      revealed: facts.filter((fact) => fact.status !== 'hidden').length,
      fullyRevealed: facts.filter((fact) => fact.status === 'revealed').length,
      total: facts.length,
      weightedPercent: totalWeight
        ? Math.round((100 * earnedWeight) / totalWeight)
        : null,
    },
  };
}
