import type { CaseSheet, GateDecision, TurnAssessment } from '@ninti/shared';

export interface FeedbackEvidence {
  caseSheet: CaseSheet;
  transcript: { speaker: 'student' | 'patient'; text: string }[];
  decisions: { question: string; decision: GateDecision }[];
  assessments: { text: string; assessment: TurnAssessment }[];
}
