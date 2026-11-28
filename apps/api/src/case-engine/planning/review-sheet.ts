import type OpenAI from 'openai';
import type { CaseSheet } from '@ninti/shared';

export interface ReviewedSheet {
  sheet: CaseSheet;
  issues: string[];
}

// Drop when the reviewer is at least this sure; a dropped fact makes the patient unsure, never wrong.
const dropAt = 0.6;

/**
 * An LLM second opinion on a planned sheet (Decisions API, one call). It removes "safe normal" answers that could
 * mislead about the diagnosis or its look-alikes, and reports clinical facts whose wording may give the diagnosis away.
 * A first version combined two checks with "or" and flagged nearly every fact, even "I don't smoke".
 */
export async function reviewSheet(client: OpenAI, model: string, sheet: CaseSheet, sourceText: string): Promise<ReviewedSheet> {
  const reviewed = sheet.facts.filter((fact) => fact.category !== 'opening');
  if (!reviewed.length) return { sheet, issues: [] };
  const decision = await client.decisions.create({
    model,
    input: [{
      role: 'developer',
      content: `You check a simulated patient's case sheet for a history-taking exercise. The student must work out the diagnosis by asking questions, so the patient describes symptoms in everyday words; describing the illness's ordinary symptoms is expected and fine.\nHidden diagnosis: ${sheet.meta.diagnosis}\nSource the case was built from:\n${sourceText}`,
    }],
    questions: reviewed.map((fact) => ({
      type: 'predicate' as const,
      name: fact.id,
      instructions: fact.normal
        ? `The source says nothing about ${fact.subcategory}, so the patient answers normally: "${fact.lay.join(' ')}". Is ${fact.subcategory} commonly affected by the hidden diagnosis or by a condition a student would consider alongside it, so that this normal answer could mislead?`
        : `The patient says: "${fact.lay.join(' ')}". Does this wording name the diagnosis, or use a phrase so specific that it gives the diagnosis away without any reasoning?`,
    })),
  });
  const flags = new Map<string, number>();
  for (const answer of decision.answers) {
    if (answer.type === 'predicate' && answer.name && answer.probability >= dropAt) flags.set(answer.name, answer.probability);
  }
  // Dropping a safe normal only makes the patient unsure, so those go automatically. Clinical facts are only reported:
  // the reviewer flagged real clues (Crohn's disease in a PML case) as giving the diagnosis away.
  const issues: string[] = [];
  const clinical = reviewed.filter((fact) => !fact.normal);
  for (const fact of clinical) {
    const probability = flags.get(fact.id);
    if (probability === undefined) continue;
    flags.delete(fact.id);
    issues.push(`${fact.id}: check by hand, may give the diagnosis away (${probability.toFixed(2)})`);
  }
  // Normals are reported too: the reviewer dropped "no allergies" from a reflux case (0.95), which only made the patient evasive.
  issues.push(...[...flags].map(([id, p]) => `${id}: check by hand, normal answer may mislead (${p.toFixed(2)})`));
  return { sheet, issues };
}
