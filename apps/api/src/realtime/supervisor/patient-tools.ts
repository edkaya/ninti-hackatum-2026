import { backgroundResult, tool } from '@openai/agents-realtime';
import { z } from 'zod';
import { recall, type RecallResult } from './stub-supervisor.js';

export function formatRecall({ facts }: RecallResult): string {
  if (facts.length === 0) {
    return 'You cannot recall anything specific about this. Say so briefly and vaguely in your own words. Do not confirm or deny any symptom or condition.';
  }
  const lines = facts.map(({ topic, answer }) => `- ${topic}: "${answer}"`).join('\n');
  return `You can tell the doctor this, in your own words and nothing more:\n${lines}`;
}

export function createPatientTools(onRecall: (question: string, result: RecallResult) => void) {
  const recallTool = tool({
    name: 'recall',
    description:
      'Remember what you know about your own health. Call it with the doctor’s question whenever they ask about your health, symptoms, why you came, medication, habits, past illnesses, family or allergies.',
    parameters: z.object({ question: z.string().describe('The doctor’s question, as they asked it.') }),
    execute: ({ question }) => {
      const result = recall(question);
      onRecall(question, result);
      return formatRecall(result);
    },
  });

  // OpenAI's documented pattern for staying silent: a no-op tool the model calls instead of speaking.
  const waitForUserTool = tool({
    name: 'wait_for_user',
    description:
      'Call this when the latest audio needs no spoken reply: silence, background noise, a cough, or the doctor only acknowledging (ok, mhm, I see) without asking anything.',
    parameters: z.object({}),
    execute: () => backgroundResult('Waiting for the doctor.'),
  });

  return [recallTool, waitForUserTool];
}
