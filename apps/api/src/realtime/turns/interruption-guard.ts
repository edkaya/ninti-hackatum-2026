import type { TransportEvent } from '@openai/agents-realtime';
import type { TurnLoopSession } from './turn-loop.js';

export type IgnoredReason = 'acknowledgement' | 'too-short' | 'echo';

export interface InterruptionGuardOptions {
  /** Return false for words that should not stop the patient, such as "mhm". Defaults to any words. */
  shouldInterrupt?(partialTranscript: string): boolean;
  /** Fewer words than this never interrupt, which filters noise the transcriber hears as one word. Default 2. */
  minWords?: number;
  /** False when OpenAI handles barge-in (`interrupt_response: true`); the guard then only reports it. Default true. */
  ownsInterruptions?: boolean;
  onInterrupted?(state: { generating: boolean; playing: boolean; msSinceSpeechStarted: number }): void;
  onIgnored?(reason: IgnoredReason, partialTranscript: string): void;
  /** Time from the student's end of speech to the patient's first audio. */
  onReplyStarted?(msSinceSpeechStopped: number): void;
  now?: () => number;
}

const echoOverlap = 0.6;

function words(text: string): string[] {
  return text.toLowerCase().replace(/[^a-z'\s]/g, ' ').split(/\s+/).filter(Boolean);
}

/**
 * Stops the patient only when the student starts speaking *while she talks* and says real words, never on
 * sound alone (coughs, cups), for sessions where the model replies on its own (`create_response: true`).
 * Requires `interrupt_response: false`.
 *
 * Only utterances that began during her speech count: with auto-replies she starts answering before the
 * student's question is transcribed, so that transcript arrives while she talks and must not cut her off.
 * Words that mostly repeat what she is saying are her own voice leaking into the microphone.
 */
export function attachInterruptionGuard(session: TurnLoopSession, options: InterruptionGuardOptions): void {
  const now = options.now ?? (() => performance.now());
  const shouldInterrupt = (partial: string) => options.shouldInterrupt?.(partial) ?? true;
  const minWords = options.minWords ?? 2;
  const ownsInterruptions = options.ownsInterruptions ?? true;
  const activeResponses = new Set<string>();
  const cancelRequested = new Set<string>();
  const bargeInItems = new Set<string>();
  const partialTranscripts = new Map<string, string>();
  let patientSpeech = '';
  let playing = false;
  let speechStartedAt = 0;
  let speechStoppedAt: number | null = null;

  const generatingResponses = () => [...activeResponses].filter((id) => !cancelRequested.has(id));
  const patientTalking = () => playing || generatingResponses().length > 0;

  const isEcho = (candidate: string[]) => {
    const spoken = new Set(words(patientSpeech));
    return candidate.filter((word) => spoken.has(word)).length / candidate.length >= echoOverlap;
  };

  const considerBargeIn = (itemId: string, partialTranscript: string) => {
    if (!ownsInterruptions || !bargeInItems.has(itemId) || !patientTalking()) return;
    const text = partialTranscript.trim();
    const candidate = words(text);
    if (candidate.length === 0) return;
    if (!shouldInterrupt(text)) return options.onIgnored?.('acknowledgement', text);
    if (candidate.length < minWords) return options.onIgnored?.('too-short', text);
    if (isEcho(candidate)) return options.onIgnored?.('echo', text);

    const generating = generatingResponses();
    const wasPlaying = playing;
    if (generating.length > 0) {
      session.transport.sendEvent({ type: 'response.cancel' });
      generating.forEach((id) => cancelRequested.add(id));
    }
    session.transport.sendEvent({ type: 'output_audio_buffer.clear' });
    playing = false;
    bargeInItems.delete(itemId);
    options.onInterrupted?.({
      generating: generating.length > 0,
      playing: wasPlaying,
      msSinceSpeechStarted: Math.round(now() - speechStartedAt),
    });
  };

  session.on('transport_event', (event: TransportEvent) => {
    switch (event.type) {
      case 'input_audio_buffer.speech_started':
        speechStartedAt = now();
        if (typeof event.item_id === 'string' && patientTalking()) bargeInItems.add(event.item_id);
        break;
      case 'input_audio_buffer.speech_stopped':
        speechStoppedAt = now();
        break;
      case 'conversation.item.input_audio_transcription.delta': {
        const partial = (partialTranscripts.get(event.item_id) ?? '') + (event.delta ?? '');
        partialTranscripts.set(event.item_id, partial);
        considerBargeIn(event.item_id, partial);
        break;
      }
      case 'conversation.item.input_audio_transcription.completed':
        considerBargeIn(event.item_id, typeof event.transcript === 'string' ? event.transcript : '');
        partialTranscripts.delete(event.item_id);
        bargeInItems.delete(event.item_id);
        break;
      case 'conversation.item.input_audio_transcription.failed':
        partialTranscripts.delete(event.item_id);
        bargeInItems.delete(event.item_id);
        break;
      case 'response.created':
        if (typeof event.response?.id === 'string') activeResponses.add(event.response.id);
        patientSpeech = '';
        break;
      case 'response.output_audio_transcript.delta':
        patientSpeech += typeof event.delta === 'string' ? event.delta : '';
        break;
      case 'response.done':
        activeResponses.delete(event.response?.id);
        cancelRequested.delete(event.response?.id);
        break;
      case 'output_audio_buffer.started':
        playing = true;
        if (speechStoppedAt !== null) options.onReplyStarted?.(Math.round(now() - speechStoppedAt));
        speechStoppedAt = null;
        break;
      case 'output_audio_buffer.cleared':
        if (!ownsInterruptions && playing) {
          options.onInterrupted?.({
            generating: generatingResponses().length > 0,
            playing: true,
            msSinceSpeechStarted: Math.round(now() - speechStartedAt),
          });
        }
        playing = false;
        break;
      case 'output_audio_buffer.stopped':
        playing = false;
        break;
    }
  });
}
