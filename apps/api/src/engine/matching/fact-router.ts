import { Injectable, Logger } from '@nestjs/common';
import OpenAI from 'openai';
import type { CaseSheet, MatchScores, StudentSignal } from '@ninti/shared';
import { AppConfig } from '../../config/app-config.js';
import { routingChoices, routingConversation, routingInstructions, type RoutedTurn } from './routing-context.js';

const routeTimeoutMs = 1200;
const signalAt = 0.5;

export interface RouteResult {
  scores: MatchScores;
  signals: StudentSignal[];
}

const signalQuestions: { name: StudentSignal; instructions: string }[] = [
  { name: 'empathy', instructions: 'Does the student show empathy or acknowledge the patient’s feelings?' },
  { name: 'judgemental', instructions: 'Is the student judgemental, blaming, rude or dismissive?' },
  { name: 'jargon', instructions: 'Does the student use medical jargon a lay patient would not understand?' },
  { name: 'summary', instructions: 'Does the student summarise or check back what the patient said?' },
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
    const work = this.client.decisions
      .create({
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
          ...signalQuestions.map((question) => ({ type: 'predicate' as const, ...question })),
        ],
      })
      .then((decision): RouteResult | null => {
        const byName = new Map(decision.answers.map((answer) => [answer.name, answer]));
        const answer = byName.get('answer');
        if (answer?.type !== 'choice') return null;
        const probability = new Map(answer.probabilities.map(({ value, probability: p }) => [String(value), p]));
        const depth = byName.get('depth');
        const signals = signalQuestions
          .map(({ name }) => byName.get(name))
          .filter((item) => item?.type === 'predicate' && item.probability >= signalAt)
          .map((item) => item!.name as StudentSignal);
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
