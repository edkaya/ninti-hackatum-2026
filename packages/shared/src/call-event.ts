import type { CoverageEvent } from './coverage-event.js';
import type { CueEvent } from './cue-event.js';
import type { MoodEvent } from './mood-event.js';
import type { TranscriptEvent } from './transcript-event.js';

/** Everything the server streams to the browser during a call (`GET /api/realtime/calls/:sessionId/events`). */
export type CallEvent = MoodEvent | TranscriptEvent | CoverageEvent | CueEvent;
