import type { RealtimeClientMessage, TransportEvent } from '@openai/agents-realtime';

export interface TurnLoopSession {
  on(event: 'transport_event', listener: (event: TransportEvent) => void): unknown;
  transport: { sendEvent(event: RealtimeClientMessage): void };
}

export type TurnStage = 'speechStopped' | 'transcriptCompleted' | 'gateDone' | 'responseSent' | 'firstAudio';

export type TurnTimings = Partial<Record<TurnStage, number>>;

export interface TurnLoopOptions {
  instructionsFor(transcript: string): string;
  /** Return false for turns that need no reply, such as a bare "ok". Defaults to always replying. */
  shouldReply?(transcript: string): boolean;
  /** Return false for words that should not stop the patient, such as "mhm". Defaults to any words. */
  shouldInterrupt?(partialTranscript: string): boolean;
  onTurnCompleted(turn: { transcript: string; timings: TurnTimings }): void;
  onInterrupted?(state: { generating: boolean; playing: boolean; msSinceSpeechStarted: number }): void;
  now?: () => number;
}

interface InFlightTurn {
  transcript: string;
  timings: TurnTimings;
  responseId?: string;
}

/**
 * Replies only once the student has finished: not speaking, and every committed utterance transcribed.
 * Transcription runs asynchronously, so a transcript can arrive after the student has started speaking
 * again; answering it immediately would produce a second, stale reply.
 *
 * Interrupts the patient only when the student's words arrive, not on any sound: voice activity alone
 * fires on coughs and cups, and stays "on" until end-of-turn detection decides, which can take seconds.
 * This requires `interrupt_response: false` on the session.
 */
export function attachTurnLoop(session: TurnLoopSession, options: TurnLoopOptions): void {
  const now = options.now ?? (() => performance.now());
  const shouldInterrupt = (partial: string) => options.shouldInterrupt?.(partial) ?? true;
  const awaitingTranscripts = new Set<string>();
  const activeResponses = new Set<string>();
  const cancelRequested = new Set<string>();
  const partialTranscripts = new Map<string, string>();
  let unanswered: string[] = [];
  let carriedQuestion: string | null = null;
  let speaking = false;
  let speechStartedAt = 0;
  let commitPending = false;
  let playing = false;
  let inFlight: InFlightTurn | null = null;
  let timings: TurnTimings = {};

  const generatingResponses = () => [...activeResponses].filter((id) => !cancelRequested.has(id));

  const stopPatient = () => {
    const generating = generatingResponses();
    if (generating.length > 0) {
      session.transport.sendEvent({ type: 'response.cancel' });
      generating.forEach((id) => cancelRequested.add(id));
    }
    if (generating.length > 0 || playing) session.transport.sendEvent({ type: 'output_audio_buffer.clear' });
    playing = false;
  };

  const interruptOnWords = (partialTranscript: string) => {
    const generating = generatingResponses().length > 0;
    const wasPlaying = playing;
    if (!generating && !wasPlaying) return;
    const words = partialTranscript.trim();
    if (!words || !shouldInterrupt(words)) return;
    stopPatient();
    options.onInterrupted?.({ generating, playing: wasPlaying, msSinceSpeechStarted: Math.round(now() - speechStartedAt) });
  };

  const respondIfStudentFinished = () => {
    if (speaking || commitPending || awaitingTranscripts.size > 0 || unanswered.length === 0) return;
    if (options.shouldReply && !options.shouldReply(unanswered.join(' '))) {
      unanswered = [];
      timings = {};
      return;
    }
    if (activeResponses.size > 0 && inFlight) carriedQuestion ??= inFlight.transcript;
    stopPatient();
    const transcript = [carriedQuestion, ...unanswered].filter(Boolean).join(' ');
    carriedQuestion = null;
    unanswered = [];
    const instructions = options.instructionsFor(transcript);
    timings.gateDone = now();
    session.transport.sendEvent({ type: 'response.create', response: { instructions } });
    timings.responseSent = now();
    inFlight = { transcript, timings };
    timings = {};
  };

  session.on('transport_event', (event) => {
    switch (event.type) {
      case 'input_audio_buffer.speech_started':
        speaking = true;
        speechStartedAt = now();
        break;
      case 'input_audio_buffer.speech_stopped':
        speaking = false;
        // The utterance that just ended is committed right after this event; wait for it.
        commitPending = true;
        timings.speechStopped = now();
        break;
      case 'input_audio_buffer.committed':
        commitPending = false;
        if (typeof event.item_id === 'string') awaitingTranscripts.add(event.item_id);
        break;
      case 'input_audio_buffer.cleared':
        commitPending = false;
        respondIfStudentFinished();
        break;
      case 'conversation.item.input_audio_transcription.delta': {
        const partial = (partialTranscripts.get(event.item_id) ?? '') + (event.delta ?? '');
        partialTranscripts.set(event.item_id, partial);
        interruptOnWords(partial);
        break;
      }
      case 'conversation.item.input_audio_transcription.completed': {
        awaitingTranscripts.delete(event.item_id);
        partialTranscripts.delete(event.item_id);
        const text = typeof event.transcript === 'string' ? event.transcript.trim() : '';
        if (text) {
          interruptOnWords(text);
          unanswered.push(text);
          timings.transcriptCompleted = now();
        }
        respondIfStudentFinished();
        break;
      }
      case 'conversation.item.input_audio_transcription.failed':
        awaitingTranscripts.delete(event.item_id);
        partialTranscripts.delete(event.item_id);
        respondIfStudentFinished();
        break;
      case 'response.created': {
        const id = event.response?.id;
        if (typeof id !== 'string') break;
        activeResponses.add(id);
        if (inFlight && !inFlight.responseId) inFlight.responseId = id;
        break;
      }
      case 'output_audio_buffer.started':
        playing = true;
        if (inFlight && inFlight.timings.firstAudio === undefined) inFlight.timings.firstAudio = now();
        break;
      case 'output_audio_buffer.stopped':
      case 'output_audio_buffer.cleared':
        playing = false;
        break;
      case 'response.done': {
        const id = event.response?.id;
        activeResponses.delete(id);
        cancelRequested.delete(id);
        if (!inFlight || inFlight.responseId !== id) break;
        // A cut-off reply's question is context for the next turn, but only new words trigger that turn.
        if (event.response?.status === 'cancelled') carriedQuestion = inFlight.transcript;
        else options.onTurnCompleted({ transcript: inFlight.transcript, timings: inFlight.timings });
        inFlight = null;
        break;
      }
    }
  });
}
