import { Injectable, Logger } from '@nestjs/common';
import OpenAI from 'openai';
import type { CaseSheet, MatchScores, StudentSignal } from '@ninti/shared';
import { AppConfig } from '../../config/app-config.js';
import { routingChoices, routingConversation, routingInstructions, type RoutedTurn } from './routing-context.js';

const routeTimeoutMs = 1200;
// Watch behaviours (jargon, judgement, stacked) fire a bit earlier than empathy: a missed one costs more feedback.
const signalAt: Record<StudentSignal, number> = {
  empathy: 0.5, jargon: 0.4, judgemental: 0.4, stacked: 0.4, 'open-question': 0.5, summary: 0.5, interrupted: 1,
};

export interface RouteResult {
  scores: MatchScores;
  signals: StudentSignal[];
}

const signalQuestions: { name: StudentSignal; instructions: string }[] = [
  { name: 'empathy', instructions: 'Does the student show empathy or acknowledge the patient’s feelings?' },
  { name: 'judgemental', instructions: 'Is the student judgemental: blaming, lecturing, rude, dismissive, or doubting the patient (e.g. "how can you not know…?", "you should have…", "seriously?")?' },
  { name: 'jargon', instructions: 'Does the student use medical jargon a lay patient would not understand?' },
  { name: 'stacked', instructions: 'Does the student ask two or more separate questions in one turn (e.g. "Do you smoke, drink, take any medication?")?' },
  { name: 'open-question', instructions: 'Is the student’s question open ("how…", "tell me about…") rather than a yes/no question?' },
];

/**
 * One Decisions API call per student turn: which fact (or own view, a normal answer, nothing), how much of it, and the
 * student's manner. It returns only choices and probabilities, never patient text; trust gates stay in the gate.
 */
@Injectable()
export class FactRouter {
  private readonly logger = new Logger(FactRouter.name);
  private readonly client: OpenAI | null;
  private readonly model: string;

  constructor(config: AppConfig) {
    this.client = config.gate?.matching === 'decisions' ? new OpenAI({ apiKey: config.openaiApiKey }) : null;
    this.model = config.gate?.decisionsModel ?? 'gpt-6-luna';
  }

  async route(caseSheet: CaseSheet, history: RoutedTurn[], student: string, heardAs?: string, told: string[] = []): Promise<RouteResult | null> {
    if (!this.client) return null;
    // Two calls in parallel: routing needs the whole case; judging manner works best on the sentence alone (inside the
    // routing call, jargon and judgement scored low even for clear cases).
    const routing = this.client.decisions.create({
      model: this.model,
      prompt_cache_key: `case-${caseSheet.id}-${caseSheet.version}`,
      input: [{ role: 'developer', content: routingInstructions(caseSheet) }, ...routingConversation(history, student, heardAs, told)],
      questions: [
        { type: 'choice', name: 'answer', instructions: 'What answers the student’s latest message?', choices: routingChoices(caseSheet) },
        {
          type: 'choice',
          name: 'depth',
          instructions: 'How much of that fact should the patient reveal now?',
          choices: [
            { value: 'next', description: 'One step more than already told (vague first).' },
            { value: 'all', description: 'Everything, because the question is specific and well aimed.' },
          ],
        },
      ],
    });
    const lastPatientLine = history.at(-1)?.patientSaid;
    const manner = this.client.decisions.create({
      model: this.model,
      input: [
        { role: 'developer', content: 'You judge how a medical student talks to a patient in a history-taking exercise. The text is a speech transcript and may contain small recognition errors.' },
        ...(lastPatientLine ? [{ role: 'assistant' as const, content: lastPatientLine }] : []),
        { role: 'user', content: heardAs && heardAs.trim() !== student.trim() ? `${student}\n(also heard as: ${heardAs})` : student },
      ],
      questions: signalQuestions.map((question) => ({ type: 'predicate' as const, ...question })),
    });
    const work = Promise.all([routing, manner])
      .then(([decision, judged]): RouteResult | null => {
        const byName = new Map(decision.answers.map((answer) => [answer.name, answer]));
        const answer = byName.get('answer');
        if (answer?.type !== 'choice') return null;
        const probability = new Map(answer.probabilities.map(({ value, probability: p }) => [String(value), p]));
        const depth = byName.get('depth');
        const scored = judged.answers.flatMap((item) => (item.type === 'predicate' && item.name ? [{ name: item.name as StudentSignal, p: item.probability }] : []));
        this.logger.log(`Manner "${student.slice(0, 60)}" ${scored.map(({ name, p }) => `${name} ${p.toFixed(2)}`).join(', ')}`);
        const signals = scored.filter(({ name, p }) => p >= signalAt[name]).map(({ name }) => name);
        return {
          signals,
          scores: {
            kind: 'probability',
            facts: Object.fromEntries(caseSheet.facts.map((fact) => [fact.id, probability.get(fact.id) ?? 0])),
            notInCase: probability.get('none') ?? 0,
            ownView: probability.get('own_view') ?? 0,
            normal: probability.get('normal') ?? 0,
            depth: depth?.type === 'choice' && depth.choice === 'all' ? 'all' : 'next',
          },
        };
      })
      .catch((error: unknown) => {
        this.logger.warn(`Routing failed, falling back to word overlap: ${String(error)}`);
        return null;
      });
    const timeout = new Promise<null>((resolve) => setTimeout(() => resolve(null), routeTimeoutMs));
    return Promise.race([work, timeout]);
  }
}
