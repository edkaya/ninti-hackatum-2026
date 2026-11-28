/**
 * A line of the conversation for the interview captions, sent over the call's event stream. The student's line arrives
 * when transcribed; the patient's grows with each delta (same `id`) and is `final` when she finishes.
 */
export interface TranscriptEvent {
  type: 'transcript';
  id: string;
  speaker: 'student' | 'patient';
  text: string;
  final: boolean;
}
