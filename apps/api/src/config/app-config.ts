import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { Injectable } from '@nestjs/common';

const rootEnvFile = resolve(import.meta.dirname, '../../../../.env');
if (existsSync(rootEnvFile)) {
  process.loadEnvFile(rootEnvFile);
}

type ReasoningEffort = 'minimal' | 'low' | 'medium' | 'high';
type TurnEagerness = 'low' | 'medium' | 'high' | 'auto';

function required(name: string): string {
  const value = process.env[name];
  if (!value) {
    throw new Error(`Missing required environment variable ${name}. Copy .env.example to .env at the repo root.`);
  }
  return value;
}

function oneOf<T extends string>(name: string, allowed: readonly T[], fallback: T): T {
  const value = process.env[name];
  if (!value) return fallback;
  if (!allowed.includes(value as T)) {
    throw new Error(`${name} must be one of ${allowed.join(', ')}.`);
  }
  return value as T;
}

@Injectable()
export class AppConfig {
  readonly port = Number(process.env.PORT ?? 3000);
  readonly openaiApiKey = required('OPENAI_API_KEY');
  readonly realtime = {
    model: process.env.OPENAI_REALTIME_MODEL ?? 'gpt-realtime-2.1-mini',
    voice: process.env.OPENAI_REALTIME_VOICE ?? 'marin',
    transcriptionModel: process.env.OPENAI_TRANSCRIPTION_MODEL ?? 'gpt-4o-mini-transcribe',
    reasoningEffort: oneOf<ReasoningEffort>('OPENAI_REALTIME_REASONING_EFFORT', ['minimal', 'low', 'medium', 'high'], 'low'),
    // Students pause and think aloud mid-question; low eagerness waits longer before ending their turn.
    turnEagerness: oneOf<TurnEagerness>('OPENAI_TURN_EAGERNESS', ['low', 'medium', 'high', 'auto'], 'low'),
  };
}
