import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { Injectable } from '@nestjs/common';

const rootEnvFile = resolve(import.meta.dirname, '../../../../.env');
if (existsSync(rootEnvFile)) {
  process.loadEnvFile(rootEnvFile);
}

type ReasoningEffort = 'minimal' | 'low' | 'medium' | 'high';
type TurnEagerness = 'low' | 'medium' | 'high' | 'auto';
type NoiseReduction = 'near_field' | 'far_field' | 'off';
type TranscriptionDelay = 'minimal' | 'low' | 'medium' | 'high' | 'xhigh';
export type TurnDetectionType = 'server_vad' | 'semantic_vad';
export type BargeIn = 'server' | 'words';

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

function numberBetween(name: string, min: number, max: number, fallback: number): number {
  const value = process.env[name];
  if (!value) return fallback;
  const parsed = Number(value);
  if (!Number.isFinite(parsed) || parsed < min || parsed > max) {
    throw new Error(`${name} must be a number between ${min} and ${max}.`);
  }
  return parsed;
}

@Injectable()
export class AppConfig {
  readonly port = Number(process.env.PORT ?? 3000);
  readonly openaiApiKey = required('OPENAI_API_KEY');
  // Until the web app sends a case (plan 0004, task 6): which seed case and persona every call plays.
  readonly patient = {
    caseId: process.env.PATIENT_CASE_ID ?? 'avelios-fatigue',
    // Unset: the case's default personality.
    personalityId: process.env.PATIENT_PERSONALITY_ID,
  };
  readonly realtime = {
    model: process.env.OPENAI_REALTIME_MODEL ?? 'gpt-realtime-2.1-mini',
    // Streams partial transcripts while the student speaks, which interruptions rely on. `delay` only applies to it.
    transcriptionModel: process.env.OPENAI_TRANSCRIPTION_MODEL ?? 'gpt-realtime-whisper',
    transcriptionDelay: oneOf<TranscriptionDelay>('OPENAI_TRANSCRIPTION_DELAY', ['minimal', 'low', 'medium', 'high', 'xhigh'], 'minimal'),
    reasoningEffort: oneOf<ReasoningEffort>('OPENAI_REALTIME_REASONING_EFFORT', ['minimal', 'low', 'medium', 'high'], 'low'),
    // server_vad has a loudness threshold, which OpenAI recommends raising for noisy rooms; semantic_vad has none.
    turnDetection: oneOf<TurnDetectionType>('TURN_DETECTION', ['server_vad', 'semantic_vad'], 'server_vad'),
    vadThreshold: numberBetween('VAD_THRESHOLD', 0, 1, 0.8),
    // Longer than OpenAI's 500 ms default so students can pause to think mid-question.
    vadSilenceMs: numberBetween('VAD_SILENCE_MS', 200, 3000, 700),
    // server: OpenAI stops the patient when speech starts (it knows what was played over WebRTC).
    // words: our guard stops her only on real words (plan 0001). Compared by ear.
    bargeIn: oneOf<BargeIn>('BARGE_IN', ['server', 'words'], 'server'),
    // Students pause and think aloud mid-question; low eagerness waits longer before ending their turn (semantic_vad).
    turnEagerness: oneOf<TurnEagerness>('OPENAI_TURN_EAGERNESS', ['low', 'medium', 'high', 'auto'], 'low'),
    // near_field for headsets, far_field for laptop or room microphones (OpenAI docs).
    noiseReduction: oneOf<NoiseReduction>('OPENAI_NOISE_REDUCTION', ['near_field', 'far_field', 'off'], 'far_field'),
    logEvents: process.env.REALTIME_LOG_EVENTS === 'true',
  };
  // Interview-sheet planner (spike 001): a reasoning model, run once per case, never during an interview.
  readonly planner = {
    model: process.env.OPENAI_TEXT_MODEL || 'gpt-5.5',
    planCreatedCases: process.env.PLAN_CREATED_CASES !== 'false',
  };
  // Post-interview written summary (a fast text model; the Decisions API only picks from choices).
  readonly feedback = {
    summaryModel: process.env.OPENAI_SUMMARY_MODEL || 'gpt-5.4-mini',
  };
  // How the gate matches a question to facts: the Decisions API with conversation context (spike 002), falling back to
  // embeddings, then word overlap; or embeddings or words alone.
  readonly gate = {
    matching: oneOf<'decisions' | 'embeddings' | 'words'>('GATE_MATCHING', ['decisions', 'embeddings', 'words'], 'decisions'),
    decisionsModel: process.env.GATE_DECISIONS_MODEL || 'gpt-6-luna',
    embeddingModel: process.env.OPENAI_EMBEDDING_MODEL || 'text-embedding-3-small',
  };
}
