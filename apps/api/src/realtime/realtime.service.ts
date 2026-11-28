import { randomUUID } from 'node:crypto';
import { BadRequestException, Injectable, Logger, NotFoundException, type OnModuleDestroy } from '@nestjs/common';
import { RealtimeAgent, RealtimeSession, type TransportEvent } from '@openai/agents-realtime';
import type { AvatarName, RealtimeCallAnswer } from '@ninti/shared';
import { AppConfig, type TurnMode } from '../config/app-config.js';
import { CaseEngineService } from '../case-engine/case-engine.service.js';
import { OpenAiCallsClient } from './clients/openai-calls.client.js';
import { SidebandTransport } from './clients/sideband-transport.js';
import { isBackchannel } from './turns/backchannel.js';
import { avatarVoice } from './persona/avatar-voice.js';
import { assertAudioOnlySdp, SdpPolicyError } from './sdp/sdp-policy.js';
import {
  testPersonaGreeting,
  testPersonaSessionInstructions,
  testPersonaSupervisorInstructions,
  testPersonaTurn,
} from './persona/test-persona.js';
import { createPatientTools } from './supervisor/patient-tools.js';
import { speakGreeting } from './turns/greeting-guard.js';
import { attachInterruptionGuard } from './turns/interruption-guard.js';
import { turnDetectionConfig } from './turns/turn-detection.js';
import { attachTurnLoop, type TurnTimings } from './turns/turn-loop.js';

interface ActiveCall {
  callId: string;
  session: RealtimeSession;
  turnMode: TurnMode;
  greeting: string;
}

const SIDEBAND_READY_TIMEOUT_MS = 10_000;

@Injectable()
export class RealtimeService implements OnModuleDestroy {
  private readonly logger = new Logger(RealtimeService.name);
  private readonly calls = new Map<string, ActiveCall>();

  constructor(
    private readonly config: AppConfig,
    private readonly openaiCalls: OpenAiCallsClient,
    private readonly cases: CaseEngineService,
  ) {}

  async startCall(offerSdp: string, avatar?: AvatarName, caseId?: string): Promise<RealtimeCallAnswer> {
    try {
      assertAudioOnlySdp(offerSdp);
    } catch (error) {
      if (error instanceof SdpPolicyError) throw new BadRequestException(error.message);
      throw error;
    }

    const consultation = caseId === undefined ? undefined : this.cases.getConsultation(caseId);
    const selectedAvatar = consultation?.avatar ?? avatar;
    const voice = selectedAvatar === undefined ? this.config.realtime.voice : avatarVoice(selectedAvatar);
    const turnMode = consultation ? 'gated' : this.config.realtime.turnMode;
    const instructions = consultation?.instructions ?? this.sessionInstructions();
    const greeting = consultation
      ? `${instructions}\nSay a brief hello. Wait for the first question before sharing any details.`
      : testPersonaGreeting();
    const { callId, answerSdp } = await this.openaiCalls.create(offerSdp, voice);
    const sessionId = randomUUID();
    const session = this.createSession(sessionId, voice, turnMode, instructions, consultation?.replyFor ?? testPersonaTurn);
    this.calls.set(sessionId, { callId, session, turnMode, greeting });
    try {
      await this.attachSideband(session, callId, instructions, turnMode);
    } catch (error) {
      await this.endCall(sessionId);
      throw error;
    }
    this.logger.log(`Call ${callId} ready (session ${sessionId}, ${turnMode} mode)`);
    return { sessionId, answerSdp };
  }

  greet(sessionId: string): void {
    const call = this.activeCall(sessionId);
    speakGreeting(call.session, {
      instructions: call.greeting,
      turnDetection: this.turnDetection(call.turnMode),
      onRestored: () => this.logger.log(`Greeting done, listening (session ${sessionId})`),
    });
  }

  private turnDetection(turnMode: TurnMode): Record<string, unknown> {
    const { turnDetection, vadThreshold, vadSilenceMs, turnEagerness, bargeIn } = this.config.realtime;
    return turnDetectionConfig({
      type: turnDetection,
      threshold: vadThreshold,
      silenceDurationMs: vadSilenceMs,
      eagerness: turnEagerness,
      createResponse: turnMode === 'supervisor',
      bargeIn,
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

  private sessionInstructions(): string {
    return this.config.realtime.turnMode === 'supervisor' ? testPersonaSupervisorInstructions : testPersonaSessionInstructions;
  }

  private createAgent(sessionId: string, turnMode: TurnMode, instructions: string): RealtimeAgent {
    if (turnMode === 'gated') {
      return new RealtimeAgent({ name: 'patient', instructions });
    }
    const tools = createPatientTools((question, { facts }) =>
      this.logger.log(`Recall (session ${sessionId}) "${question}" → [${facts.map((fact) => fact.topic).join(', ')}]`),
    );
    return new RealtimeAgent({ name: 'patient', instructions, tools });
  }

  private createSession(sessionId: string, voice: string, turnMode: TurnMode, instructions: string, instructionsFor: (question: string) => string): RealtimeSession {
    const { model, transcriptionModel, transcriptionDelay, reasoningEffort, noiseReduction, logEvents, bargeIn } =
      this.config.realtime;
    const session = new RealtimeSession(this.createAgent(sessionId, turnMode, instructions), {
      transport: new SidebandTransport(),
      model,
      config: {
        reasoning: { effort: reasoningEffort },
        audio: {
          input: {
            transcription:
              transcriptionModel === 'gpt-realtime-whisper'
                ? { model: transcriptionModel, delay: transcriptionDelay }
                : { model: transcriptionModel },
            noiseReduction: noiseReduction === 'off' ? null : { type: noiseReduction },
            turnDetection: this.turnDetection(turnMode),
          },
          output: { voice },
        },
      },
    });

    const onInterrupted = ({ generating, playing, msSinceSpeechStarted }: { generating: boolean; playing: boolean; msSinceSpeechStarted: number }) =>
      this.logger.log(`Interrupted (session ${sessionId}) after ${msSinceSpeechStarted}ms generating=${generating} playing=${playing}`);
    if (turnMode === 'supervisor') {
      attachInterruptionGuard(session, {
        ownsInterruptions: bargeIn === 'words',
        shouldInterrupt: (partial) => !isBackchannel(partial),
        onInterrupted,
        onIgnored: (reason, text) => this.logger.log(`Ignored barge-in (session ${sessionId}) ${reason}: "${text}"`),
        onReplyStarted: (ms) => this.logger.log(`Reply (session ${sessionId}) firstAudio=${ms}ms after speech stopped`),
      });
    } else {
      attachTurnLoop(session, {
        instructionsFor,
        shouldReply: (transcript) => !isBackchannel(transcript),
        shouldInterrupt: (partial) => bargeIn === 'words' && !isBackchannel(partial),
        onInterrupted,
        onTurnCompleted: ({ transcript, timings }) => this.logTurn(sessionId, transcript, timings),
      });
    }
    if (logEvents) this.logEventTimeline(session, sessionId);
    session.on('error', (error) => this.logger.error(`Session ${sessionId}: ${JSON.stringify(error.error)}`));
    // The SDK does not reliably report a closed browser call on the sideband (openai-agents-js#684), so clean up on any disconnect.
    session.transport.on('connection_change', (status) => {
      if (status === 'disconnected') void this.endCall(sessionId);
    });
    return session;
  }

  private async attachSideband(session: RealtimeSession, callId: string, instructions: string, turnMode: TurnMode): Promise<void> {
    const expectAutoResponse = turnMode === 'supervisor';
    const expectedTools = expectAutoResponse ? ['recall', 'wait_for_user'] : [];
    let onEvent: (event: TransportEvent) => void = () => {};
    const ready = new Promise<void>((resolve, reject) => {
      const timeout = setTimeout(() => reject(new Error('Timed out waiting for the sideband session config.')), SIDEBAND_READY_TIMEOUT_MS);
      onEvent = (event) => {
        if (event.type !== 'session.updated' || event.session?.instructions !== instructions) return;
        clearTimeout(timeout);
        // In gated mode an auto-response would answer without passing through the gate.
        if (event.session?.audio?.input?.turn_detection?.create_response !== expectAutoResponse) {
          reject(new Error(`Realtime session did not confirm create_response: ${expectAutoResponse}.`));
          return;
        }
        const tools: unknown[] = Array.isArray(event.session?.tools) ? event.session.tools : [];
        const registered = new Set(tools.map((tool) => (tool as { name?: string }).name));
        const missing = expectedTools.filter((name) => !registered.has(name));
        // Without `recall`, the patient could only guess about her health.
        if (missing.length > 0) {
          reject(new Error(`Realtime session is missing tools: ${missing.join(', ')}.`));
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

  private logEventTimeline(session: RealtimeSession, sessionId: string): void {
    const startedAt = performance.now();
    const loggedDeltaItems = new Set<string>();
    session.on('transport_event', (event) => {
      if (!/^(input_audio_buffer|conversation\.item\.input_audio_transcription|response\.(created|done)|output_audio_buffer)/.test(event.type)) return;
      if (event.type.endsWith('transcription.delta')) {
        const itemId = 'item_id' in event ? String(event.item_id) : '';
        if (loggedDeltaItems.has(itemId)) return;
        loggedDeltaItems.add(itemId);
      }
      const ms = Math.round(performance.now() - startedAt);
      this.logger.log(`[${sessionId.slice(0, 8)}] +${ms}ms ${event.type}${event.type.endsWith('.delta') ? ' (first)' : ''}`);
    });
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
