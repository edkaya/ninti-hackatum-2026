import { Injectable, Logger } from '@nestjs/common';
import OpenAI from 'openai';
import type { CaseSheet } from '@ninti/shared';
import { AppConfig } from '../../config/app-config.js';
import { planInterview } from './plan-interview.js';
import type { PlannedSheet } from './to-interview-sheet.js';

@Injectable()
export class InterviewPlanner {
  private readonly logger = new Logger(InterviewPlanner.name);
  private readonly client: OpenAI;

  constructor(private readonly config: AppConfig) {
    this.client = new OpenAI({ apiKey: config.openaiApiKey });
  }

  get enabled(): boolean {
    return this.config.planner.planCreatedCases;
  }

  async plan(source: CaseSheet, patientActor?: unknown): Promise<PlannedSheet> {
    const started = performance.now();
    const planned = await planInterview(this.client, { planner: this.config.planner.model }, source, patientActor);
    this.logger.log(
      `Planned ${source.id}: ${planned.sheet.facts.length} facts in ${Math.round((performance.now() - started) / 1000)}s` +
        (planned.issues.length ? `; dropped ${planned.issues.join('; ')}` : ''),
    );
    return planned;
  }
}
