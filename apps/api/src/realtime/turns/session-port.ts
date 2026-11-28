import type { RealtimeClientMessage, TransportEvent } from '@openai/agents-realtime';

/** The slice of a RealtimeSession the turn helpers need, so they can be tested with a fake. */
export interface SessionPort {
  on(event: 'transport_event', listener: (event: TransportEvent) => void): unknown;
  transport: { sendEvent(event: RealtimeClientMessage): void };
}
