import { randomUUID } from 'node:crypto';
import { BadRequestException, Injectable, Logger, NotFoundException, type OnModuleDestroy } from '@nestjs/common';
import { RealtimeAgent, RealtimeSession, type TransportEvent } from '@openai/agents-realtime';
import type { RealtimeCallAnswer } from '@ninti/shared';
import { AppConfig } from '../config/app-config.js';
import { OpenAiCallsClient } from './clients/openai-calls.client.js';
import { isBackchannel } from './turns/backchannel.js';
import { assertAudioOnlySdp, SdpPolicyError } from './sdp/sdp-policy.js';
import { testPersonaGreeting, testPersonaSessionInstructions, testPersonaTurn } from './persona/test-persona.js';
import { attachTurnLoop, type TurnTimings } from './turns/turn-loop.js';

interface ActiveCall {
  callId: string;
  session: RealtimeSession;
}

const SIDEBAND_READY_TIMEOUT_MS = 10_000;

@Injectable()
export class RealtimeService implements OnModuleDestroy {
  private readonly logger = new Logger(RealtimeService.name);
  private readonly calls = new Map<string, ActiveCall>();

  constructor(
    private readonly config: AppConfig,
    private readonly openaiCalls: OpenAiCallsClient,
  ) {}

  async startCall(offerSdp: string): Promise<RealtimeCallAnswer> {
    try {
      assertAudioOnlySdp(offerSdp);
    } catch (error) {
      if (error instanceof SdpPolicyError) throw new BadRequestException(error.message);
      throw error;
    }

    const { callId, answerSdp } = await this.openaiCalls.create(offerSdp);
    const sessionId = randomUUID();
    const session = this.createSession(sessionId);
    this.calls.set(sessionId, { callId, session });
    try {
      await this.attachSideband(session, callId);
    } catch (error) {
      await this.endCall(sessionId);
      throw error;
    }
    this.logger.log(`Call ${callId} ready (session ${sessionId})`);
    return { sessionId, answerSdp };
  }

  greet(sessionId: string): void {
    this.activeCall(sessionId).session.transport.sendEvent({
      type: 'response.create',
      response: { instructions: testPersonaGreeting() },
    });
  }

  async endCall(sessionId: string): Promise<void> {
    const call = this.calls.get(sessionId);
    if (!call) return;
    this.calls.delete(sessionId);
    call.session.close();
    try {
      await this.openaiCalls.hangup(call.callId);
    } catch (error) {
      this.logger.warn(`Hangup of ${call.callId} failed: ${String(error)}`);
    }
    this.logger.log(`Call ${call.callId} ended (session ${sessionId})`);
  }

  async onModuleDestroy(): Promise<void> {
    await Promise.all([...this.calls.keys()].map((sessionId) => this.endCall(sessionId)));
  }

  private activeCall(sessionId: string): ActiveCall {
    const call = this.calls.get(sessionId);
    if (!call) throw new NotFoundException(`No active call for session ${sessionId}.`);
    return call;
  }

  private createSession(sessionId: string): RealtimeSession {
    const { model, voice, transcriptionModel, reasoningEffort, turnEagerness } = this.config.realtime;
    const session = new RealtimeSession(new RealtimeAgent({ name: 'patient', instructions: testPersonaSessionInstructions }), {
      transport: 'websocket',
      model,
      config: {
        reasoning: { effort: reasoningEffort },
        audio: {
          input: {
            transcription: { model: transcriptionModel },
            turnDetection: { type: 'semantic_vad', eagerness: turnEagerness, createResponse: false, interruptResponse: true },
          },
          output: { voice },
        },
      },
    });

    attachTurnLoop(session, {
      instructionsFor: testPersonaTurn,
      shouldReply: (transcript) => !isBackchannel(transcript),
      onTurnCompleted: ({ transcript, timings }) => this.logTurn(sessionId, transcript, timings),
    });
    session.on('error', (error) => this.logger.error(`Session ${sessionId}: ${JSON.stringify(error.error)}`));
    // The SDK does not reliably report a closed browser call on the sideband (openai-agents-js#684), so clean up on any disconnect.
    session.transport.on('connection_change', (status) => {
      if (status === 'disconnected') void this.endCall(sessionId);
    });
    return session;
  }

  private async attachSideband(session: RealtimeSession, callId: string): Promise<void> {
    let onEvent: (event: TransportEvent) => void = () => {};
    const ready = new Promise<void>((resolve, reject) => {
      const timeout = setTimeout(() => reject(new Error('Timed out waiting for the sideband session config.')), SIDEBAND_READY_TIMEOUT_MS);
      onEvent = (event) => {
        if (event.type !== 'session.updated' || event.session?.instructions !== testPersonaSessionInstructions) return;
        clearTimeout(timeout);
        // If auto-response were on, the model would answer without passing through the gate.
        if (event.session?.audio?.input?.turn_detection?.create_response !== false) {
          reject(new Error('Realtime session did not confirm create_response: false.'));
          return;
        }
        resolve();
      };
      session.on('transport_event', onEvent);
    });
    try {
      await Promise.all([session.connect({ apiKey: this.config.openaiApiKey, callId }), ready]);
    } finally {
      session.off('transport_event', onEvent);
    }
  }

  private logTurn(sessionId: string, transcript: string, timings: TurnTimings): void {
    const start = timings.speechStopped;
    const since = (stage: keyof TurnTimings) =>
      start !== undefined && timings[stage] !== undefined ? `${Math.round(timings[stage] - start)}ms` : 'n/a';
    this.logger.log(
      `Turn (session ${sessionId}) transcript=${since('transcriptCompleted')} gate=${since('gateDone')} ` +
        `sent=${since('responseSent')} firstAudio=${since('firstAudio')} chars=${transcript.length}`,
    );
  }
}
