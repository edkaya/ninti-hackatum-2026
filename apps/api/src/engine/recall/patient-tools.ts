import { backgroundResult, tool } from '@openai/agents-realtime';
import { z } from 'zod';

export function createPatientTools(recall: (question: string) => Promise<string>) {
  const recallTool = tool({
    name: 'recall',
    description:
      'Remember what you know about your own health. Call it with the doctor’s question whenever they ask about your health, symptoms, why you came, medication, habits, past illnesses, family or allergies.',
    parameters: z.object({ question: z.string().describe('The doctor’s question, as they asked it.') }),
    execute: ({ question }) => recall(question),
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
