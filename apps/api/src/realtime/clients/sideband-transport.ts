import { OpenAIRealtimeWebSocket } from '@openai/agents-realtime';

/**
 * The SDK's WebSocket transport assumes it plays the audio itself, so it cancels and truncates the reply on
 * every `input_audio_buffer.speech_started`, a cough included (openaiRealtimeWebsocket.js in 0.22.0). Here the
 * browser plays audio over WebRTC and the turn loop decides when the student really interrupted, so voice
 * activity alone must not stop the patient.
 */
export class SidebandTransport extends OpenAIRealtimeWebSocket {
  override interrupt(): void {}
}
