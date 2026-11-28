import type { RealtimeClientMessage, TransportEvent } from '@openai/agents-realtime';
import { attachTurnLoop, type TurnLoopSession, type TurnTimings } from './turn-loop.js';

function setup(now?: () => number) {
  let listener: (event: TransportEvent) => void = () => {};
  const sent: RealtimeClientMessage[] = [];
  const completed: { transcript: string; timings: TurnTimings }[] = [];
  const session: TurnLoopSession = {
    on: (_event, l) => {
      listener = l;
    },
    transport: { sendEvent: (event) => sent.push(event) },
  };
  attachTurnLoop(session, {
    instructionsFor: (transcript) => `reply to: ${transcript}`,
    shouldInterrupt: (partial) => !/^m+hm$/i.test(partial),
    onTurnCompleted: (turn) => completed.push(turn),
    now,
  });
  const emit = (...events: TransportEvent[]) => events.forEach((event) => listener(event));
  const utterance = (itemId: string, transcript: string): TransportEvent[] => [
    { type: 'input_audio_buffer.speech_started' },
    { type: 'input_audio_buffer.speech_stopped' },
    { type: 'input_audio_buffer.committed', item_id: itemId },
    { type: 'conversation.item.input_audio_transcription.completed', item_id: itemId, transcript },
  ];
  const created = (sent: RealtimeClientMessage[]) => sent.filter((event) => event.type === 'response.create');
  return { emit, utterance, sent, completed, created };
}

describe('attachTurnLoop', () => {
  it('sends one response.create with the instructions once the student has finished', () => {
    const { emit, utterance, sent } = setup();

    emit(...utterance('a', ' Any pain? '));

    expect(sent).toEqual([{ type: 'response.create', response: { instructions: 'reply to: Any pain?' } }]);
  });

  it('waits while the student is still speaking and answers the combined turn once', () => {
    const { emit, sent, created } = setup();

    emit(
      { type: 'input_audio_buffer.speech_started' },
      { type: 'input_audio_buffer.speech_stopped' },
      { type: 'input_audio_buffer.committed', item_id: 'a' },
      { type: 'input_audio_buffer.speech_started' },
      { type: 'conversation.item.input_audio_transcription.completed', item_id: 'a', transcript: 'Do you' },
    );
    expect(sent).toEqual([]);

    emit(
      { type: 'input_audio_buffer.speech_stopped' },
      { type: 'input_audio_buffer.committed', item_id: 'b' },
      { type: 'conversation.item.input_audio_transcription.completed', item_id: 'b', transcript: 'smoke?' },
    );
    expect(created(sent)).toEqual([{ type: 'response.create', response: { instructions: 'reply to: Do you smoke?' } }]);
  });

  it('waits for the transcript of every committed utterance', () => {
    const { emit, sent } = setup();

    emit(
      { type: 'input_audio_buffer.committed', item_id: 'a' },
      { type: 'input_audio_buffer.committed', item_id: 'b' },
      { type: 'conversation.item.input_audio_transcription.completed', item_id: 'a', transcript: 'Hello' },
    );
    expect(sent).toEqual([]);

    emit({ type: 'conversation.item.input_audio_transcription.completed', item_id: 'b', transcript: 'there' });
    expect(sent).toHaveLength(1);
  });

  it('carries the question of an interrupted reply into the next turn', () => {
    const { emit, utterance, sent, created } = setup();

    emit(...utterance('a', 'What brings you in?'), { type: 'response.created', response: { id: 'r1' } });
    emit({ type: 'response.done', response: { id: 'r1', status: 'cancelled' } });
    emit(...utterance('b', 'Sorry, go on.'));

    expect(created(sent).map((event) => event.response.instructions)).toEqual([
      'reply to: What brings you in?',
      'reply to: What brings you in? Sorry, go on.',
    ]);
  });

  it('ignores the late completion of a reply it already replaced', () => {
    const { emit, utterance, completed } = setup();

    emit({ type: 'response.created', response: { id: 'greeting' } });
    emit(...utterance('a', 'Hi'), { type: 'response.created', response: { id: 'r1' } });
    emit({ type: 'response.done', response: { id: 'greeting', status: 'cancelled' } });
    emit({ type: 'response.done', response: { id: 'r1', status: 'completed' } });

    expect(completed.map((turn) => turn.transcript)).toEqual(['Hi']);
  });

  it('stays silent when shouldReply rejects the turn', () => {
    let listener: (event: TransportEvent) => void = () => {};
    const sent: RealtimeClientMessage[] = [];
    attachTurnLoop(
      { on: (_event, l) => void (listener = l), transport: { sendEvent: (event) => sent.push(event) } },
      { instructionsFor: () => 'x', shouldReply: (t) => t !== 'Ok.', onTurnCompleted: () => {} },
    );

    for (const event of [
      { type: 'input_audio_buffer.speech_started' },
      { type: 'input_audio_buffer.speech_stopped' },
      { type: 'input_audio_buffer.committed', item_id: 'a' },
      { type: 'conversation.item.input_audio_transcription.completed', item_id: 'a', transcript: 'Ok.' },
    ]) {
      listener(event);
    }

    expect(sent).toEqual([]);
  });

  describe('interruptions', () => {
    const delta = (itemId: string, text: string): TransportEvent => ({
      type: 'conversation.item.input_audio_transcription.delta',
      item_id: itemId,
      delta: text,
    });

    it('keeps talking through a cough: sound without words', () => {
      const { emit, sent } = setup();
      emit({ type: 'response.created', response: { id: 'r1' } }, { type: 'output_audio_buffer.started' });
      emit(
        { type: 'input_audio_buffer.speech_started' },
        { type: 'input_audio_buffer.speech_stopped' },
        { type: 'input_audio_buffer.committed', item_id: 'cough' },
        { type: 'conversation.item.input_audio_transcription.completed', item_id: 'cough', transcript: '' },
      );

      expect(sent).toEqual([]);
    });

    it('keeps talking through an acknowledgement', () => {
      const { emit, sent } = setup();
      emit({ type: 'response.created', response: { id: 'r1' } });
      emit({ type: 'input_audio_buffer.speech_started' }, delta('b', 'Mhm'));

      expect(sent).toEqual([]);
    });

    it('stops as soon as the student says real words', () => {
      const { emit, sent } = setup();
      emit({ type: 'response.created', response: { id: 'r1' } }, { type: 'output_audio_buffer.started' });
      emit({ type: 'input_audio_buffer.speech_started' }, delta('b', 'Wait,'), delta('b', ' sorry'));

      expect(sent.map((event) => event.type)).toEqual(['response.cancel', 'output_audio_buffer.clear']);
    });

    it('stops playback that continues after the reply finished generating', () => {
      const { emit, sent } = setup();
      emit(
        { type: 'response.created', response: { id: 'r1' } },
        { type: 'output_audio_buffer.started' },
        { type: 'response.done', response: { id: 'r1', status: 'completed' } },
        { type: 'input_audio_buffer.speech_started' },
        delta('b', 'Hold on'),
      );

      expect(sent.map((event) => event.type)).toEqual(['output_audio_buffer.clear']);
    });

    it('does not start over after an interruption without new words', () => {
      const { emit, utterance, sent, created } = setup();
      emit(...utterance('a', 'What brings you in?'), { type: 'response.created', response: { id: 'r1' } });
      emit({ type: 'response.done', response: { id: 'r1', status: 'cancelled' } });
      emit(
        { type: 'input_audio_buffer.speech_started' },
        { type: 'input_audio_buffer.speech_stopped' },
        { type: 'input_audio_buffer.committed', item_id: 'noise' },
        { type: 'conversation.item.input_audio_transcription.completed', item_id: 'noise', transcript: '' },
      );

      expect(created(sent)).toHaveLength(1);
    });

    it('cancels each reply only once', () => {
      const { emit, utterance, sent } = setup();
      emit({ type: 'response.created', response: { id: 'greeting' } });
      emit(...utterance('a', 'Hi there'));

      expect(sent.map((event) => event.type)).toEqual(['response.cancel', 'output_audio_buffer.clear', 'response.create']);
    });
  });

  it('ignores empty transcripts', () => {
    const { emit, utterance, sent } = setup();

    emit(...utterance('a', '   '));

    expect(sent).toEqual([]);
  });

  it('reports the latency of every stage once the reply is done', () => {
    let clock = 0;
    const { emit, utterance, completed } = setup(() => (clock += 10));

    emit(...utterance('a', 'Hello'));
    emit({ type: 'response.created', response: { id: 'r1' } }, { type: 'output_audio_buffer.started' });
    emit({ type: 'response.done', response: { id: 'r1', status: 'completed' } });

    expect(completed).toEqual([
      {
        transcript: 'Hello',
        timings: { speechStopped: 20, transcriptCompleted: 30, gateDone: 40, responseSent: 50, firstAudio: 60 },
      },
    ]);
  });
});
