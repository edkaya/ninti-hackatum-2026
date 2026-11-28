import { OpenAIRealtimeWebSocket } from '@openai/agents-realtime';
import { SidebandTransport } from './sideband-transport.js';

describe('SidebandTransport', () => {
  it('leaves interruptions to the turn loop instead of cancelling on voice activity', () => {
    const transport = new SidebandTransport();
    const sendEvent = vi.spyOn(transport, 'sendEvent').mockImplementation(() => {});
    const cancel = vi.spyOn(transport as unknown as { _cancelResponse(): void }, '_cancelResponse');

    transport.interrupt();

    expect(sendEvent).not.toHaveBeenCalled();
    expect(cancel).not.toHaveBeenCalled();
  });

  it('differs from the SDK default, which cancels on interrupt', () => {
    const transport = new OpenAIRealtimeWebSocket();
    const cancel = vi
      .spyOn(transport as unknown as { _cancelResponse(): void }, '_cancelResponse')
      .mockImplementation(() => {});

    transport.interrupt();

    expect(cancel).toHaveBeenCalled();
  });
});
