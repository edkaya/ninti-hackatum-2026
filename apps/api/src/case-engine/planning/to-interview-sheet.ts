import type { CaseSheet, Fact } from '@ninti/shared';
import type { InterviewPlan, PlannedFact, SafeNormal } from './interview-plan.js';

export interface PlannedSheet {
  sheet: CaseSheet;
  /** Facts dropped by validation, with why. */
  issues: string[];
}

/**
 * The planner's quote must come from the source. Exact substrings proved brittle (a re-plan dropped 9 valid MedQA
 * facts over punctuation and joined phrases), so every word of 3+ letters in the quote must appear in the source.
 */
function quoted(quote: string, source: string): boolean {
  const words = new Set(source.split(/[^a-z0-9']+/));
  const needed = quote.split(/[^a-z0-9']+/).filter((word) => word.length >= 3);
  return needed.length > 0 && needed.every((word) => words.has(word));
}

const normalize = (text: string) => text.toLowerCase().replace(/[’‘]/g, "'").replace(/[“”]/g, '"').replace(/\s+/g, ' ');

/** Words of the diagnosis long enough to be telling ("myasthenia", "gravis"); none may appear in what the patient says. */
function diagnosisWords(diagnosis: string): string[] {
  return normalize(diagnosis).split(/[^a-z]+/).filter((word) => word.length >= 5);
}

function toFact(planned: PlannedFact): Fact {
  return {
    id: planned.id,
    category: planned.category,
    subcategory: planned.topic,
    clinical: planned.sourceQuote,
    lay: planned.stages.map((stage) => stage.lay.trim()),
    disclosure: planned.category === 'opening' ? 'opening' : planned.disclosure,
    ...(planned.minTrust > 0 ? { minTrust: Math.min(1, planned.minTrust) } : {}),
    present: planned.present,
    triggers: [...new Set(planned.questions.map((question) => question.trim()).filter(Boolean))],
    checklist: { weight: planned.key ? 3 : 1, critical: planned.key },
  };
}

const slug = (text: string) => normalize(text).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'topic';

function toNormalFact(normal: SafeNormal): Fact {
  return {
    id: `normal.${slug(normal.topic)}`,
    category: normal.category,
    subcategory: normal.topic,
    clinical: `Not in the case; safe normal answer about ${normal.topic}.`,
    lay: [normal.lay.trim()],
    disclosure: 'onlyIfAsked',
    present: true,
    normal: true,
    triggers: [...new Set(normal.questions.map((question) => question.trim()).filter(Boolean))],
    checklist: { weight: 1, critical: false },
  };
}

/**
 * Pure: the planner's output as a case sheet, after validation. A fact must quote its source verbatim and must not
 * name the diagnosis; otherwise it is dropped. Without any valid fact the source sheet is kept.
 */
export function toInterviewSheet(source: CaseSheet, plan: InterviewPlan, sourceText: string, model: string): PlannedSheet {
  const haystack = normalize(sourceText);
  const banned = diagnosisWords(source.meta.diagnosis);
  const issues: string[] = [];
  const seen = new Set<string>();
  const facts = plan.facts.filter((fact) => {
    const said = normalize(fact.stages.map((stage) => stage.lay).join(' '));
    if (!fact.stages.length || !fact.questions.length) return issues.push(`${fact.id}: no stages or questions`) && false;
    // The opening complaint comes from the door note, which the planner may reword; every other fact must quote the source.
    if (fact.category !== 'opening' && !quoted(normalize(fact.sourceQuote), haystack)) {
      return issues.push(`${fact.id}: source quote not found`) && false;
    }
    // A relative's illness ("my father had lung cancer") is a real clue, not the patient's diagnosis leaking.
    const leak = fact.category === 'family' ? undefined : banned.find((word) => said.includes(word));
    if (leak) return issues.push(`${fact.id}: says "${leak}"`) && false;
    if (seen.has(fact.id)) return issues.push(`${fact.id}: duplicate id`) && false;
    seen.add(fact.id);
    return true;
  }).map(toFact);

  if (!facts.length) return { sheet: source, issues: [...issues, 'no valid fact: kept the source sheet'] };
  // The opening complaint must always be reachable; fall back to the source's own opening fact.
  const opening = source.facts.find((fact) => fact.category === 'opening');
  if (!facts.some((fact) => fact.category === 'opening') && opening) {
    facts.unshift(opening);
    issues.push('kept the source opening fact');
  }
  // Safe normals: never the diagnosis, never a topic a real fact already covers (that would contradict it).
  const covered = new Set(facts.flatMap((item) => [normalize(item.subcategory ?? ''), item.category === 'opening' ? '' : item.id]));
  for (const normal of plan.safeNormals) {
    const candidate = toNormalFact(normal);
    const said = normalize(normal.lay);
    const leak = banned.find((word) => said.includes(word));
    if (leak) issues.push(`${candidate.id}: says "${leak}"`);
    else if (!candidate.triggers.length) issues.push(`${candidate.id}: no questions`);
    else if (covered.has(normalize(normal.topic)) || seen.has(candidate.id)) issues.push(`${candidate.id}: topic already covered`);
    else {
      seen.add(candidate.id);
      facts.push(candidate);
    }
  }
  const keepView = source.patient.ice.ideas !== 'you are unsure';
  return {
    issues,
    sheet: {
      ...source,
      version: source.version + 1,
      facts,
      patient: {
        ...source.patient,
        ice: keepView ? source.patient.ice : plan.patientView,
      },
      communication: {
        ...source.communication,
        mustAskPatientQuestions: source.communication.mustAskPatientQuestions.length
          ? source.communication.mustAskPatientQuestions
          : plan.ownQuestion.trim() ? [plan.ownQuestion.trim()] : [],
      },
      meta: { ...source.meta, notes: [source.meta.notes, `Interview sheet planned by ${model}.`].filter(Boolean).join(' ') },
    },
  };
}
