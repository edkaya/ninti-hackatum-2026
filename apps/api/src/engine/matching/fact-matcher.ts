import { Injectable, Logger } from '@nestjs/common';
import OpenAI from 'openai';
import type { CaseSheet, MatchScores } from '@ninti/shared';
import { AppConfig } from '../../config/app-config.js';
import { buildIndex, historyTopics, scoreQuery, type SemanticIndex, type Vector } from './semantic-index.js';

const scoreTimeoutMs = 500;
const maxCachedTexts = 5000;

/**
 * Matches student questions to facts by meaning (embeddings). The I/O lives here; the gate only reads the scores.
 * Any failure or a slow call returns null, and the gate falls back to word overlap.
 */
@Injectable()
export class FactMatcher {
  private readonly logger = new Logger(FactMatcher.name);
  private readonly client: OpenAI | null;
  private readonly model: string;
  private readonly vectors = new Map<string, Promise<Vector>>();
  private readonly indexes = new Map<string, Promise<SemanticIndex | null>>();

  constructor(config: AppConfig) {
    this.client = config.gate?.matching === 'embeddings' || config.gate?.matching === 'decisions' ? new OpenAI({ apiKey: config.openaiApiKey }) : null;
    this.model = config.gate?.embeddingModel ?? 'text-embedding-3-small';
  }

  /** Embeds a case's phrasings once per case version (one batch call), in the background. */
  prepare(caseSheet: CaseSheet): Promise<SemanticIndex | null> {
    if (!this.client) return Promise.resolve(null);
    const key = `${caseSheet.id}@${caseSheet.version}`;
    let index = this.indexes.get(key);
    if (!index) {
      const started = performance.now();
      const texts = [...caseSheet.facts.flatMap((fact) => fact.triggers), ...historyTopics.flat()];
      index = this.embedAll(texts)
        .then(() => this.collect(texts))
        .then((vectors) => {
          this.logger.log(`Indexed ${key}: ${texts.length} phrasings in ${Math.round(performance.now() - started)}ms`);
          return buildIndex(caseSheet, (text) => vectors.get(text)!);
        })
        .catch((error: unknown) => {
          this.logger.warn(`Indexing ${key} failed, using word overlap: ${String(error)}`);
          this.indexes.delete(key);
          return null;
        });
      this.indexes.set(key, index);
    }
    return index;
  }

  /** Starts embedding a transcript as soon as it arrives, so `recall` finds it ready. */
  warm(text: string): void {
    if (this.client && text.trim()) void this.vector(text).catch(() => undefined);
  }

  async score(index: Promise<SemanticIndex | null>, texts: string[]): Promise<MatchScores | null> {
    if (!this.client) return null;
    const work = (async () => {
      const ready = await index;
      if (!ready) return null;
      return scoreQuery(ready, await Promise.all(texts.filter((text) => text.trim()).map((text) => this.vector(text))));
    })();
    const timeout = new Promise<null>((resolve) => setTimeout(() => resolve(null), scoreTimeoutMs));
    return Promise.race([work.catch(() => null), timeout]);
  }

  private vector(text: string): Promise<Vector> {
    let vector = this.vectors.get(text);
    if (!vector) {
      vector = this.request([text]).then(([first]) => first);
      vector.catch(() => this.vectors.delete(text));
      this.remember(text, vector);
    }
    return vector;
  }

  private async embedAll(texts: string[]): Promise<void> {
    const missing = [...new Set(texts)].filter((text) => !this.vectors.has(text));
    for (let start = 0; start < missing.length; start += 1000) {
      const batch = missing.slice(start, start + 1000);
      const request = this.request(batch);
      batch.forEach((text, position) => this.remember(text, request.then((vectors) => vectors[position])));
      await request;
    }
  }

  private async collect(texts: string[]): Promise<Map<string, Vector>> {
    const unique = [...new Set(texts)];
    const vectors = await Promise.all(unique.map((text) => this.vector(text)));
    return new Map(unique.map((text, position) => [text, vectors[position]]));
  }

  private async request(input: string[]): Promise<Vector[]> {
    const response = await this.client!.embeddings.create({ model: this.model, input });
    return response.data.map((item) => item.embedding);
  }

  private remember(text: string, vector: Promise<Vector>): void {
    if (this.vectors.size >= maxCachedTexts) this.vectors.delete(this.vectors.keys().next().value!);
    this.vectors.set(text, vector);
  }
}
