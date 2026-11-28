import type { TransportEvent } from '@openai/agents-realtime';
import type { SessionPort } from './session-port.js';

const restoreFallbackMs = 8000;

/**
 * Speaks the greeting with turn detection switched off, then clears what the microphone picked up and
 * switches it back on. In the first seconds of a WebRTC call echo cancellation hasn't adapted yet, so the
 * greeting leaks into the microphone and would otherwise trigger a reply to itself.
 */
export function speakGreeting(
  session: SessionPort,
  options: { instructions: string; turnDetection: Record<string, unknown>; onRestored?(): void },
): void {
  let restored = false;
  let fallback: ReturnType<typeof setTimeout> | undefined;
  const restore = () => {
    if (restored) return;
    restored = true;
    clearTimeout(fallback);
    try {
      session.transport.sendEvent({ type: 'input_audio_buffer.clear' });
      session.transport.sendEvent({
        type: 'session.update',
        session: { type: 'realtime', audio: { input: { turn_detection: options.turnDetection } } },
      });
    } catch {
      // The call ended before the fallback fired; there is nothing left to restore.
      return;
    }
    options.onRestored?.();
  };

  session.on('transport_event', (event: TransportEvent) => {
    if (restored) return;
    if (event.type === 'output_audio_buffer.stopped') restore();
    // Only if playback events never arrive: response.done comes before playback ends, so wait a while.
    if (event.type === 'response.done') fallback ??= setTimeout(restore, restoreFallbackMs);
  });

  session.transport.sendEvent({
    type: 'session.update',
    session: { type: 'realtime', audio: { input: { turn_detection: null } } },
  });
  // No tools: given the chance, the model invented the doctor's first question and called `recall` with it.
  session.transport.sendEvent({ type: 'response.create', response: { instructions: options.instructions, tool_choice: 'none' } });
}
