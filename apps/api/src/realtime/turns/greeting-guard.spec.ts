import type { RealtimeClientMessage, TransportEvent } from '@openai/agents-realtime';
import { speakGreeting } from './greeting-guard.js';

function setup() {
  let listener: (event: TransportEvent) => void = () => {};
  const sent: RealtimeClientMessage[] = [];
  speakGreeting(
    { on: (_event, l) => void (listener = l), transport: { sendEvent: (event) => sent.push(event) } },
    { instructions: 'Say hello.', turnDetection: { type: 'server_vad' } },
  );
  return { sent, emit: (event: TransportEvent) => listener(event) };
}

describe('speakGreeting', () => {
  it('greets with turn detection and tools off', () => {
    const { sent } = setup();
    expect(sent).toEqual([
      { type: 'session.update', session: { type: 'realtime', audio: { input: { turn_detection: null } } } },
      { type: 'response.create', response: { instructions: 'Say hello.', tool_choice: 'none' } },
    ]);
  });

  it('clears the echo and restores turn detection once the greeting has played', () => {
    const { sent, emit } = setup();
    emit({ type: 'output_audio_buffer.stopped' });
    emit({ type: 'output_audio_buffer.stopped' });
    expect(sent.slice(2)).toEqual([
      { type: 'input_audio_buffer.clear' },
      { type: 'session.update', session: { type: 'realtime', audio: { input: { turn_detection: { type: 'server_vad' } } } } },
    ]);
  });

  it('does not throw when the call ended before the fallback fires', () => {
    vi.useFakeTimers();
    let listener: (event: TransportEvent) => void = () => {};
    let closed = false;
    speakGreeting(
      {
        on: (_event, l) => void (listener = l),
        transport: {
          sendEvent: () => {
            if (closed) throw new Error('WebSocket is not connected.');
          },
        },
      },
      { instructions: 'Say hello.', turnDetection: { type: 'server_vad' } },
    );
    listener({ type: 'response.done', response: { id: 'greeting' } });
    closed = true;
    expect(() => vi.advanceTimersByTime(8000)).not.toThrow();
    vi.useRealTimers();
  });

  it('restores turn detection even if playback events never arrive', () => {
    vi.useFakeTimers();
    const { sent, emit } = setup();
    emit({ type: 'response.done', response: { id: 'greeting' } });
    vi.advanceTimersByTime(8000);
    expect(sent.map((event) => event.type)).toEqual([
      'session.update',
      'response.create',
      'input_audio_buffer.clear',
      'session.update',
    ]);
    vi.useRealTimers();
  });
});
