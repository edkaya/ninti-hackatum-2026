import type { BargeIn, TurnDetectionType } from '../../config/app-config.js';

export interface TurnDetectionSettings {
  type: TurnDetectionType;
  threshold: number;
  silenceDurationMs: number;
  eagerness: 'low' | 'medium' | 'high' | 'auto';
  createResponse: boolean;
  bargeIn: BargeIn;
}

/** Raw (snake_case) Realtime API turn detection, used both at session start and when re-enabled after the greeting. */
export function turnDetectionConfig(settings: TurnDetectionSettings): Record<string, unknown> {
  const shared = { create_response: settings.createResponse, interrupt_response: settings.bargeIn === 'server' };
  if (settings.type === 'semantic_vad') {
    return { type: 'semantic_vad', eagerness: settings.eagerness, ...shared };
  }
  return {
    type: 'server_vad',
    threshold: settings.threshold,
    prefix_padding_ms: 300,
    silence_duration_ms: settings.silenceDurationMs,
    ...shared,
  };
}
