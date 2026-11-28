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
  onTurnCompleted(turn: { transcript: string; timings: TurnTimings }): void;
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
 */
export function attachTurnLoop(session: TurnLoopSession, options: TurnLoopOptions): void {
  const now = options.now ?? (() => performance.now());
  const awaitingTranscripts = new Set<string>();
  const activeResponses = new Set<string>();
  let unanswered: string[] = [];
  let speaking = false;
  let commitPending = false;
  let inFlight: InFlightTurn | null = null;
  let timings: TurnTimings = {};

  const respondIfStudentFinished = () => {
    if (speaking || commitPending || awaitingTranscripts.size > 0 || unanswered.length === 0) return;
    if (options.shouldReply && !options.shouldReply(unanswered.join(' '))) {
      unanswered = [];
      timings = {};
      return;
    }
    if (activeResponses.size > 0) {
      session.transport.sendEvent({ type: 'response.cancel' });
      if (inFlight) unanswered.unshift(inFlight.transcript);
    }
    const transcript = unanswered.join(' ');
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
      case 'conversation.item.input_audio_transcription.completed': {
        awaitingTranscripts.delete(event.item_id);
        const text = typeof event.transcript === 'string' ? event.transcript.trim() : '';
        if (text) {
          unanswered.push(text);
          timings.transcriptCompleted = now();
        }
        respondIfStudentFinished();
        break;
      }
      case 'conversation.item.input_audio_transcription.failed':
        awaitingTranscripts.delete(event.item_id);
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
        if (inFlight && inFlight.timings.firstAudio === undefined) inFlight.timings.firstAudio = now();
        break;
      case 'response.done': {
        const id = event.response?.id;
        activeResponses.delete(id);
        if (!inFlight || inFlight.responseId !== id) break;
        // A reply cut off by the student still owes an answer; carry its question into the next turn.
        if (event.response?.status === 'cancelled') unanswered.unshift(inFlight.transcript);
        else options.onTurnCompleted({ transcript: inFlight.transcript, timings: inFlight.timings });
        inFlight = null;
        break;
      }
    }
  });
}
