import { randomUUID } from 'node:crypto';
import { BadRequestException, Injectable, Logger, NotFoundException, type OnModuleDestroy } from '@nestjs/common';
import { RealtimeAgent, RealtimeSession, type TransportEvent } from '@openai/agents-realtime';
import type { AvatarName, CallEvent, CoverageAreaId, CoverageEvent, CoverageState, CueEvent, InterviewRecord, MoodEvent, PersonalityId, RealtimeCallAnswer, TranscriptEvent } from '@ninti/shared';
import { BehaviorSubject, merge, type Observable, Subject } from 'rxjs';
import { CaseEngineService } from '../case-engine/case-engine.service.js';
import { AppConfig } from '../config/app-config.js';
import { EngineService, type MoodChange, type PatientAgentConfig } from '../engine/engine.service.js';
import { FeedbackService } from '../feedback/feedback.service.js';
import { InterviewsService } from '../interviews/interviews.service.js';
import { coverageStates, emptyTally } from '../engine/coverage/coverage.js';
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
  transcripts: Subject<TranscriptEvent | CoverageEvent | CueEvent>;
  startedAt: Date;
  coverage: Record<CoverageAreaId, CoverageState>;
  moments: CueEvent[];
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
    private readonly cases: CaseEngineService,
    private readonly interviews: InterviewsService,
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
      const moods = new BehaviorSubject<MoodEvent>({ type: 'mood', mood: this.engine.mood(sessionId) ?? 'neutral', trust: this.engine.trust(sessionId) ?? 2 });
      this.calls.set(sessionId, {
        callId, session, patient, moods, transcripts: new Subject<TranscriptEvent | CoverageEvent | CueEvent>(),
        startedAt: new Date(), coverage: coverageStates({}), moments: [],
      });
      this.engine.onCallEvent(sessionId, (event) => this.onCallEvent(sessionId, event));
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
  callEvents(sessionId: string): Observable<CallEvent> {
    const call = this.activeCall(sessionId);
    return merge(call.moods.asObservable(), call.transcripts.asObservable());
  }

  /** Ends the call, evaluates it and stores the interview for the case's history. */
  async finishCall(sessionId: string, notes: string): Promise<InterviewRecord> {
    const call = this.activeCall(sessionId);
    const evidence = this.engine.feedbackEvidence(sessionId);
    if (!evidence) throw new NotFoundException('Interview evidence is unavailable.');
    const finishedAt = new Date();
    const closing = this.endCall(sessionId);
    const [feedback] = await Promise.all([this.feedback.evaluate(evidence, notes), closing]);
    const { patient } = call;
    const record: InterviewRecord = {
      id: sessionId,
      caseId: patient.caseId,
      patient: this.cases.summary(patient.caseId),
      avatar: patient.avatar,
      personality: { id: patient.personalityId, label: patient.personalityLabel },
      startedAt: call.startedAt.toISOString(),
      finishedAt: finishedAt.toISOString(),
      notes,
      coverage: call.coverage,
      communication: call.moments.at(-1)?.tally ?? emptyTally(),
      moments: call.moments,
      feedback,
    };
    try {
      await this.interviews.save(record);
    } catch (error) {
      // The student still gets the feedback; only the history entry is lost.
      this.logger.error(`Saving interview ${sessionId} failed: ${String(error)}`);
    }
    return record;
  }

  private onCallEvent(sessionId: string, event: TranscriptEvent | CoverageEvent | CueEvent): void {
    const call = this.calls.get(sessionId);
    if (!call) return;
    if (event.type === 'coverage') call.coverage = event.areas;
    if (event.type === 'cue') call.moments.push(event);
    call.transcripts.next(event);
  }

  async endCall(sessionId: string): Promise<void> {
    const call = this.calls.get(sessionId);
    if (!call) return;
    this.calls.delete(sessionId);
    call.moods.complete();
    call.transcripts.complete();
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

    // Captions for the interview view: the student's line once transcribed, the patient's as she speaks.
    const patientLines = new Map<string, string>();
    let patientPlaying = false;
    session.on('transport_event', (event) => {
      if (event.type === 'output_audio_buffer.started') patientPlaying = true;
      else if (event.type === 'output_audio_buffer.stopped' || event.type === 'output_audio_buffer.cleared') patientPlaying = false;
      else if (event.type === 'input_audio_buffer.speech_started' && patientPlaying) this.engine.studentInterrupted(sessionId);
      const transcripts = this.calls.get(sessionId)?.transcripts;
      if (!transcripts) return;
      if (event.type === 'conversation.item.input_audio_transcription.completed' && typeof event.transcript === 'string' && event.transcript.trim()) {
        transcripts.next({ type: 'transcript', id: String(event.item_id), speaker: 'student', text: event.transcript.trim(), final: true });
      } else if (event.type === 'response.output_audio_transcript.delta' && typeof event.delta === 'string') {
        const id = String(event.item_id);
        const text = (patientLines.get(id) ?? '') + event.delta;
        patientLines.set(id, text);
        transcripts.next({ type: 'transcript', id, speaker: 'patient', text, final: false });
      } else if (event.type === 'response.output_audio_transcript.done' && typeof event.transcript === 'string') {
        const id = String(event.item_id);
        patientLines.delete(id);
        if (event.transcript.trim()) transcripts.next({ type: 'transcript', id, speaker: 'patient', text: event.transcript, final: true });
      }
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
    call.moods.next({ type: 'mood', mood: change.mood, trust: change.trust });
    if (!change.moodChanged) return;
    const agent = new RealtimeAgent({ name: 'patient', instructions: change.instructions, tools: call.patient.tools });
    call.session.updateAgent(agent).catch((error: unknown) => this.logger.warn(`Mood update failed (session ${sessionId}): ${String(error)}`));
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
    // Captions for the interview view: the student's line once transcribed, the patient's as she speaks.
    const patientLines = new Map<string, string>();
    let patientPlaying = false;
    session.on('transport_event', (event) => {
      if (event.type === 'output_audio_buffer.started') patientPlaying = true;
      else if (event.type === 'output_audio_buffer.stopped' || event.type === 'output_audio_buffer.cleared') patientPlaying = false;
      else if (event.type === 'input_audio_buffer.speech_started' && patientPlaying) this.engine.studentInterrupted(sessionId);
      const transcripts = this.calls.get(sessionId)?.transcripts;
      if (!transcripts) return;
      if (event.type === 'conversation.item.input_audio_transcription.completed' && typeof event.transcript === 'string' && event.transcript.trim()) {
        transcripts.next({ type: 'transcript', id: String(event.item_id), speaker: 'student', text: event.transcript.trim(), final: true });
      } else if (event.type === 'response.output_audio_transcript.delta' && typeof event.delta === 'string') {
        const id = String(event.item_id);
        const text = (patientLines.get(id) ?? '') + event.delta;
        patientLines.set(id, text);
        transcripts.next({ type: 'transcript', id, speaker: 'patient', text, final: false });
      } else if (event.type === 'response.output_audio_transcript.done' && typeof event.transcript === 'string') {
        const id = String(event.item_id);
        patientLines.delete(id);
        if (event.transcript.trim()) transcripts.next({ type: 'transcript', id, speaker: 'patient', text: event.transcript, final: true });
      }
    });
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
