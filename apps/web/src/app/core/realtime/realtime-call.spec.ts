import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { describe, expect, it, vi } from 'vitest';
import { RealtimeCall } from './realtime-call';

describe('RealtimeCall cancellation', () => {
  it('releases a microphone granted after leaving the room', async () => {
    const stop = vi.fn();
    const microphone = { getTracks: () => [{ stop }] } as unknown as MediaStream;
    let grant!: (stream: MediaStream) => void;
    const permission = new Promise<MediaStream>((resolve) => { grant = resolve; });
    const mediaDevices = Object.getOwnPropertyDescriptor(navigator, 'mediaDevices');
    Object.defineProperty(navigator, 'mediaDevices', {
      configurable: true,
      value: { getUserMedia: () => permission },
    });

    try {
      TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
      const call = TestBed.inject(RealtimeCall);
      const start = call.start('Harold');
      await call.end();
      grant(microphone);
      await start;

      expect(stop).toHaveBeenCalledOnce();
      expect(call.status()).toBe('ended');
      TestBed.inject(HttpTestingController).expectNone('/api/realtime/calls');
    } finally {
      if (mediaDevices) Object.defineProperty(navigator, 'mediaDevices', mediaDevices);
      else Reflect.deleteProperty(navigator, 'mediaDevices');
    }
  });
});
