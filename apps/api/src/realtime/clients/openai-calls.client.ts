import { Injectable } from '@nestjs/common';
import OpenAI from 'openai';
import { AppConfig } from '../../config/app-config.js';
import { assertAudioOnlySdp } from '../sdp/sdp-policy.js';

export interface CreatedCall {
  callId: string;
  answerSdp: string;
}

export function parseCallId(location: string | null): string {
  const url = new URL(location ?? '', 'https://api.openai.com');
  const match = /^\/v1\/realtime\/calls\/(rtc_[A-Za-z0-9_-]+)$/.exec(url.pathname);
  if (url.origin !== 'https://api.openai.com' || !match?.[1]) {
    throw new Error('Realtime returned no valid call location.');
  }
  return match[1];
}

@Injectable()
export class OpenAiCallsClient {
  private readonly openai: OpenAI;

  constructor(private readonly config: AppConfig) {
    this.openai = new OpenAI({ apiKey: config.openaiApiKey, timeout: 15_000, maxRetries: 0 });
  }

  async create(offerSdp: string): Promise<CreatedCall> {
    const response = await this.openai.realtime.calls.create({
      sdp: offerSdp,
      session: {
        type: 'realtime',
        model: this.config.realtime.model,
        audio: { output: { voice: this.config.realtime.voice } },
      },
    });
    const callId = parseCallId(response.headers.get('location'));
    const answerSdp = await response.text();
    try {
      assertAudioOnlySdp(answerSdp);
    } catch (error) {
      await this.hangup(callId).catch(() => undefined);
      throw error;
    }
    return { callId, answerSdp };
  }

  async hangup(callId: string): Promise<void> {
    await this.openai.realtime.calls.hangup(callId);
  }
}
