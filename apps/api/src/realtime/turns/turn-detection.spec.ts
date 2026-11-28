import { turnDetectionConfig, type TurnDetectionSettings } from './turn-detection.js';

const base: TurnDetectionSettings = {
  type: 'server_vad',
  threshold: 0.8,
  silenceDurationMs: 700,
  eagerness: 'low',
  createResponse: true,
  bargeIn: 'server',
};

describe('turnDetectionConfig', () => {
  it('builds server_vad with a loudness threshold and lets OpenAI handle barge-in', () => {
    expect(turnDetectionConfig(base)).toEqual({
      type: 'server_vad',
      threshold: 0.8,
      prefix_padding_ms: 300,
      silence_duration_ms: 700,
      create_response: true,
      interrupt_response: true,
    });
  });

  it('builds semantic_vad with eagerness and leaves barge-in to us in words mode', () => {
    expect(turnDetectionConfig({ ...base, type: 'semantic_vad', bargeIn: 'words', createResponse: false })).toEqual({
      type: 'semantic_vad',
      eagerness: 'low',
      create_response: false,
      interrupt_response: false,
    });
  });
});
