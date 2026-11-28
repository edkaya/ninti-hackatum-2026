import type { RealtimeClientMessage, TransportEvent } from '@openai/agents-realtime';
import { attachInterruptionGuard, type IgnoredReason } from './interruption-guard.js';

function setup() {
  let listener: (event: TransportEvent) => void = () => {};
  const sent: RealtimeClientMessage[] = [];
  const ignored: IgnoredReason[] = [];
  const replyLatencies: number[] = [];
  let clock = 0;
  attachInterruptionGuard(
    { on: (_event, l) => void (listener = l), transport: { sendEvent: (event) => sent.push(event) } },
    {
      shouldInterrupt: (partial) => !/^(m+hm|ok(ay)?)\W*$/i.test(partial),
      onIgnored: (reason) => ignored.push(reason),
      onReplyStarted: (ms) => replyLatencies.push(ms),
      now: () => (clock += 100),
    },
  );
  const emit = (...events: TransportEvent[]) => events.forEach((event) => listener(event));
  const patientTalking = (text = 'Well, I have just been a bit tired lately.'): TransportEvent[] => [
    { type: 'response.created', response: { id: 'r1' } },
    { type: 'output_audio_buffer.started' },
    { type: 'response.output_audio_transcript.delta', delta: text },
  ];
  const studentStarts = (itemId: string): TransportEvent => ({ type: 'input_audio_buffer.speech_started', item_id: itemId });
  const delta = (itemId: string, text: string): TransportEvent => ({
    type: 'conversation.item.input_audio_transcription.delta',
    item_id: itemId,
    delta: text,
  });
  return { emit, patientTalking, studentStarts, delta, sent, ignored, replyLatencies };
}

describe('attachInterruptionGuard', () => {
  it('does not cut off her answer when the finished question is transcribed late', () => {
    const { emit, studentStarts, patientTalking, sent } = setup();
    emit(studentStarts('question'), { type: 'input_audio_buffer.speech_stopped' }, ...patientTalking());
    emit({
      type: 'conversation.item.input_audio_transcription.completed',
      item_id: 'question',
      transcript: 'What brings you in today?',
    });
    expect(sent).toEqual([]);
  });

  it('stops her when the student talks over her with real words', () => {
    const { emit, patientTalking, studentStarts, delta, sent } = setup();
    emit(...patientTalking(), studentStarts('b'), delta('b', 'Sorry, wait'));
    expect(sent.map((event) => event.type)).toEqual(['response.cancel', 'output_audio_buffer.clear']);
  });

  it('ignores a single word, which is often noise heard as a word', () => {
    const { emit, patientTalking, studentStarts, delta, sent, ignored } = setup();
    emit(...patientTalking(), studentStarts('b'), delta('b', 'You'));
    expect(sent).toEqual([]);
    expect(ignored).toEqual(['too-short']);
  });

  it('ignores her own voice leaking into the microphone', () => {
    const { emit, patientTalking, studentStarts, delta, sent, ignored } = setup();
    emit(...patientTalking(), studentStarts('b'), delta('b', 'been a bit tired'));
    expect(sent).toEqual([]);
    expect(ignored).toEqual(['echo']);
  });

  it('ignores acknowledgements and coughs', () => {
    const { emit, patientTalking, studentStarts, delta, sent, ignored } = setup();
    emit(...patientTalking(), studentStarts('b'), delta('b', 'Mhm'));
    emit(studentStarts('cough'), {
      type: 'conversation.item.input_audio_transcription.completed',
      item_id: 'cough',
      transcript: '',
    });
    expect(sent).toEqual([]);
    expect(ignored).toEqual(['acknowledgement']);
  });

  it('stops her only once per interrupting utterance', () => {
    const { emit, patientTalking, studentStarts, delta, sent } = setup();
    emit(...patientTalking(), studentStarts('b'), delta('b', 'Hold on'), delta('b', ' a second'));
    expect(sent).toHaveLength(2);
  });

  it('only reports interruptions when OpenAI handles barge-in', () => {
    let listener: (event: TransportEvent) => void = () => {};
    const sent: RealtimeClientMessage[] = [];
    const interrupted: boolean[] = [];
    attachInterruptionGuard(
      { on: (_event, l) => void (listener = l), transport: { sendEvent: (event) => sent.push(event) } },
      { ownsInterruptions: false, onInterrupted: ({ playing }) => interrupted.push(playing) },
    );
    for (const event of [
      { type: 'response.created', response: { id: 'r1' } },
      { type: 'output_audio_buffer.started' },
      { type: 'input_audio_buffer.speech_started', item_id: 'b' },
      { type: 'conversation.item.input_audio_transcription.delta', item_id: 'b', delta: 'Sorry, wait' },
      { type: 'output_audio_buffer.cleared' },
    ]) {
      listener(event);
    }
    expect(sent).toEqual([]);
    expect(interrupted).toEqual([true]);
  });

  it('reports the time from the end of the student’s speech to her first audio', () => {
    const { emit, replyLatencies } = setup();
    emit({ type: 'input_audio_buffer.speech_stopped' }, { type: 'response.created', response: { id: 'r1' } });
    emit({ type: 'output_audio_buffer.started' });
    expect(replyLatencies).toEqual([100]);
  });
});
