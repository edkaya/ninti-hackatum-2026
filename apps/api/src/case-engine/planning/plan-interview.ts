import type OpenAI from 'openai';
import type { CaseSheet } from '@ninti/shared';
import { caseBrief } from './case-brief.js';
import { type InterviewPlan, interviewPlanSchema, plannerInstructions } from './interview-plan.js';
import { reviewSheet } from './review-sheet.js';
import { type PlannedSheet, toInterviewSheet } from './to-interview-sheet.js';

/** One reasoning-model call per case, offline (never during an interview). Spike 001: about 40 s and 4k tokens. */
export async function planInterview(
  client: OpenAI,
  models: { planner: string; reviewer?: string },
  source: CaseSheet,
  patientActor?: unknown,
): Promise<PlannedSheet> {
  const brief = caseBrief(source, patientActor);
  const response = await client.responses.create({
    model: models.planner,
    reasoning: { effort: 'medium' },
    instructions: plannerInstructions,
    input: JSON.stringify(brief, null, 1),
    text: { format: { type: 'json_schema', name: 'interview_sheet', strict: true, schema: interviewPlanSchema } },
  });
  const plan = JSON.parse(response.output_text) as InterviewPlan;
  // Everything the planner may quote: the door note and what the patient knows, not the hidden diagnosis.
  const { hiddenDiagnosis: _hidden, ...quotable } = brief;
  const sourceText = JSON.stringify(quotable);
  const planned = toInterviewSheet(source, plan, sourceText, models.planner);
  if (planned.sheet === source || !models.reviewer) return planned;
  const reviewed = await reviewSheet(client, models.reviewer, planned.sheet, sourceText);
  return { sheet: reviewed.sheet, issues: [...planned.issues, ...reviewed.issues] };
}
