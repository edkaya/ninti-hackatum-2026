import { randomUUID } from 'node:crypto';
import { BadRequestException, Injectable, Logger, NotFoundException, type OnModuleDestroy } from '@nestjs/common';
import { RealtimeAgent, RealtimeSession, type TransportEvent } from '@openai/agents-realtime';
import type { AvatarName, InterviewFeedback, MoodEvent, PersonalityId, RealtimeCallAnswer } from '@ninti/shared';
import { BehaviorSubject, type Observable } from 'rxjs';
import { AppConfig } from '../config/app-config.js';
import { EngineService, type MoodChange, type PatientAgentConfig } from '../engine/engine.service.js';
import { FeedbackService } from '../feedback/feedback.service.js';
import { OpenAiCallsClient } from './clients/openai-calls.client.js';
import { SidebandTransport } from './clients/sideband-transport.js';
import { assertAudioOnlySdp, SdpPolicyError } from './sdp/sdp-policy.js';
import { isBackchannel } from './turns/backchannel.js';
import { speakGreeting } from './turns/greeting-guard.js';
import { attachInterruptionGuard } from './turns/interruption-guard.js';
import { turnDetectionConfig } from './turns/turn-detection.js';

interface ActiveCall {
  callId: string;
  session: RealtimeSession;
  patient: PatientAgentConfig;
  moods: BehaviorSubject<MoodEvent>;
}

const SIDEBAND_READY_TIMEOUT_MS = 10_000;
const PATIENT_TOOLS = ['recall', 'wait_for_user'];

@Injectable()
export class RealtimeService implements OnModuleDestroy {
  private readonly logger = new Logger(RealtimeService.name);
  private readonly calls = new Map<string, ActiveCall>();

  constructor(
    private readonly config: AppConfig,
    private readonly openaiCalls: OpenAiCallsClient,
    private readonly engine: EngineService,
    private readonly feedback: FeedbackService,
  ) {}

  async startCall(
    offerSdp: string,
    encounter: { caseId?: string; personalityId?: PersonalityId; avatar?: AvatarName } = {},
  ): Promise<RealtimeCallAnswer> {
    try {
      assertAudioOnlySdp(offerSdp);
    } catch (error) {
      if (error instanceof SdpPolicyError) throw new BadRequestException(error.message);
      throw error;
    }

    const sessionId = randomUUID();
    const patient = this.engine.start(sessionId, encounter);
    const { voice } = patient;
    let callId: string | undefined;
    try {
      const call = await this.openaiCalls.create(offerSdp, voice);
      callId = call.callId;
      const session = this.createSession(sessionId, patient, voice);
      this.engine.onMoodChange(sessionId, (change) => this.changeMood(sessionId, change));
      const moods = new BehaviorSubject<MoodEvent>({ type: 'mood', mood: this.engine.mood(sessionId) ?? 'neutral' });
      this.calls.set(sessionId, { callId, session, patient, moods });
      await this.attachSideband(session, callId, patient.instructions);
      this.logger.log(
        `Call ${callId} ready (session ${sessionId}, ${encounter.caseId ?? this.config.patient.caseId}, ${patient.personalityId}, ${patient.avatar})`,
      );
      return { sessionId, answerSdp: call.answerSdp };
    } catch (error) {
      if (callId && this.calls.has(sessionId)) await this.endCall(sessionId);
      else this.engine.end(sessionId);
      throw error;
    }
  }

  greet(sessionId: string): void {
    const { session, patient } = this.activeCall(sessionId);
    speakGreeting(session, {
      instructions: patient.greetingInstructions,
      turnDetection: this.turnDetection(),
      onRestored: () => this.logger.log(`Greeting done, listening (session ${sessionId})`),
    });
  }

  /** The patient's mood for the avatar: the current one first, then every change. Ends with the call. */
  moodEvents(sessionId: string): Observable<MoodEvent> {
    return this.activeCall(sessionId).moods.asObservable();
  }

  async finishCall(sessionId: string, notes: string): Promise<InterviewFeedback> {
    this.activeCall(sessionId);
    const evidence = this.engine.feedbackEvidence(sessionId);
    if (!evidence) throw new NotFoundException('Interview evidence is unavailable.');
    const closing = this.endCall(sessionId);
    const [report] = await Promise.all([this.feedback.evaluate(evidence, notes), closing]);
    return report;
  }

  async endCall(sessionId: string): Promise<void> {
    const call = this.calls.get(sessionId);
    if (!call) return;
    this.calls.delete(sessionId);
    call.moods.complete();
    this.engine.end(sessionId);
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

  private turnDetection(): Record<string, unknown> {
    const { turnDetection, vadThreshold, vadSilenceMs, turnEagerness, bargeIn } = this.config.realtime;
    return turnDetectionConfig({
      type: turnDetection,
      threshold: vadThreshold,
      silenceDurationMs: vadSilenceMs,
      eagerness: turnEagerness,
      createResponse: true,
      bargeIn,
    });
  }

  private createSession(sessionId: string, patient: PatientAgentConfig, voice: string): RealtimeSession {
    const { model, transcriptionModel, transcriptionDelay, reasoningEffort, noiseReduction, logEvents, bargeIn } = this.config.realtime;
    const agent = new RealtimeAgent({ name: 'patient', instructions: patient.instructions, tools: patient.tools });
    const session = new RealtimeSession(agent, {
      transport: new SidebandTransport(),
      model,
      config: {
        reasoning: { effort: reasoningEffort },
        audio: {
          input: {
            transcription:
              // Pinned to English: unpinned, a mumbled phrase was transcribed as Swedish ("Jag är inte sorry").
              transcriptionModel === 'gpt-realtime-whisper'
                ? { model: transcriptionModel, delay: transcriptionDelay, language: 'en' }
                : { model: transcriptionModel, language: 'en' },
            noiseReduction: noiseReduction === 'off' ? null : { type: noiseReduction },
            turnDetection: this.turnDetection(),
          },
          output: { voice },
        },
      },
    });

    session.on('transport_event', (event) => {
      if (event.type === 'conversation.item.input_audio_transcription.completed' && typeof event.transcript === 'string') {
        this.engine.studentSaid(sessionId, event.transcript);
      } else if (event.type === 'response.output_audio_transcript.done' && typeof event.transcript === 'string') {
        this.engine.patientSaid(sessionId, event.transcript);
      }
    });
    attachInterruptionGuard(session, {
      ownsInterruptions: bargeIn === 'words',
      shouldInterrupt: (partial) => !isBackchannel(partial),
      onInterrupted: ({ generating, playing, msSinceSpeechStarted }) =>
        this.logger.log(`Interrupted (session ${sessionId}) after ${msSinceSpeechStarted}ms generating=${generating} playing=${playing}`),
      onIgnored: (reason, text) => this.logger.log(`Ignored barge-in (session ${sessionId}) ${reason}: "${text}"`),
      onReplyStarted: (ms) => this.logger.log(`Reply (session ${sessionId}) firstAudio=${ms}ms after speech stopped`),
    });
    if (logEvents) this.logEventTimeline(session, sessionId);
    session.on('error', (error) => this.logger.error(`Session ${sessionId}: ${JSON.stringify(error.error)}`));
    // The SDK does not reliably report a closed browser call on the sideband (openai-agents-js#684), so clean up on any disconnect.
    session.transport.on('connection_change', (status) => {
      if (status === 'disconnected') void this.endCall(sessionId);
    });
    return session;
  }

  /**
   * A mood change is rare, so re-sending the instructions is affordable (it does reset the prompt cache).
   * `updateAgent` rebuilds the config from what the session last sent, so turn detection and tools stay.
   */
  private changeMood(sessionId: string, change: MoodChange): void {
    const call = this.calls.get(sessionId);
    if (!call) return;
    const agent = new RealtimeAgent({ name: 'patient', instructions: change.instructions, tools: call.patient.tools });
    call.session.updateAgent(agent).catch((error: unknown) => this.logger.warn(`Mood update failed (session ${sessionId}): ${String(error)}`));
    call.moods.next({ type: 'mood', mood: change.mood });
    this.logger.log(`Mood (session ${sessionId}) → ${change.mood}`);
  }

  private async attachSideband(session: RealtimeSession, callId: string, instructions: string): Promise<void> {
    let onEvent: (event: TransportEvent) => void = () => {};
    const ready = new Promise<void>((resolve, reject) => {
      const timeout = setTimeout(() => reject(new Error('Timed out waiting for the sideband session config.')), SIDEBAND_READY_TIMEOUT_MS);
      onEvent = (event) => {
        if (event.type !== 'session.updated' || event.session?.instructions !== instructions) return;
        clearTimeout(timeout);
        if (event.session?.audio?.input?.turn_detection?.create_response !== true) {
          reject(new Error('Realtime session did not confirm create_response: true.'));
          return;
        }
        const tools: unknown[] = Array.isArray(event.session?.tools) ? event.session.tools : [];
        const registered = new Set(tools.map((tool) => (tool as { name?: string }).name));
        const missing = PATIENT_TOOLS.filter((name) => !registered.has(name));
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
}
