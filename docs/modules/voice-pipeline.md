# Voice Pipeline

**Owner:** Ege Dogu Kaya · **Code:** `apps/api/src/realtime/`, `apps/web/src/app/core/` (realtime service)

Connects the browser to OpenAI GPT Realtime over WebRTC. The backend creates each call and joins it through a sideband WebSocket so it can steer it. Voice traffic does **not** go through LangChain. The backend side uses the OpenAI Agents SDK (`@openai/agents-realtime`, pinned); see Decisions in [architecture](../architecture.md). Implementation plan: [plan 0001](../plans/0001-realtime-voice-integration.md).

## Turn loop
1. **Connect.** The student clicks "Knock and enter". The browser resumes its audio context (this needs a user gesture), gets the microphone with echo cancellation on, and sends an audio-only SDP offer to the backend. The backend creates the call at OpenAI with the API key and the session config, returns the SDP answer, and attaches a sideband `RealtimeSession` (Agents SDK) using the call ID. Audio then flows directly between the browser and OpenAI over WebRTC.
2. **Patient greets.** The backend sends `response.create` with a greeting instruction, and the session timer starts.
3. **Student speaks.** GPT Realtime detects speech (semantic VAD) and the end of the turn, then transcribes it.
4. **Gate decides.** The backend passes the transcript to the [Gate Engine](gate-engine.md), which returns the facts allowed this turn and the mood.
5. **Patient replies.** The backend sends `response.create` with only the allowed facts. Voice streams to the browser over WebRTC, and the avatar lip-syncs to it.
6. **Check and log.** On `response.done`, the verifier checks what was said, updates the ledger and logs the turn (see [Patient Engine](patient-engine.md)).
7. **Repeat** steps 3–6. If the student interrupts, the patient stops mid-sentence and the loop restarts at step 3.
8. **End.** The student ends the consultation, the connection closes, and the session log goes to the Feedback Engine.

Calls with a case ID use the case’s avatar and voice and run in gated mode. Their reply prompts contain only matched lay answers from the case preview. Calls without a case ID continue to use the configured turn mode.

## Session config
| Setting | Value |
|---|---|
| Turn detection | `TURN_DETECTION`: `server_vad` (default; `VAD_THRESHOLD` 0.8, which OpenAI recommends raising for noisy rooms, and `VAD_SILENCE_MS` 700 so students can pause) or `semantic_vad` (`OPENAI_TURN_EAGERNESS`). Built in `turns/turn-detection.ts`. |
| `create_response` | `true` in supervisor mode, `false` in gated mode (see Turn modes) |
| `interrupt_response` | `BARGE_IN=server` (default): `true`, so OpenAI stops the patient when speech starts and truncates what wasn't played over WebRTC. `BARGE_IN=words`: `false`, and our guard stops her only on real words. |
| Input transcription | `OPENAI_TRANSCRIPTION_MODEL` (default `gpt-realtime-whisper`, which streams partial transcripts while the student speaks) with `OPENAI_TRANSCRIPTION_DELAY` (default `minimal`). Final choice pending plan 0001, task 2. |
| Voice | The server resolves the selected avatar’s voice and sets it on call creation and sideband attach. Offers without an avatar use `OPENAI_REALTIME_VOICE` (default `marin`) |
| Model | `OPENAI_REALTIME_MODEL` (default `gpt-realtime-2.1-mini` for development) |
| Reasoning effort | `OPENAI_REALTIME_REASONING_EFFORT` (default `low`) |
| Noise reduction | `OPENAI_NOISE_REDUCTION`: `far_field` (default, laptop mics), `near_field` (headsets) or `off`. Filters input before turn detection. |
| Turn eagerness | `OPENAI_TURN_EAGERNESS` (default `low`): waits up to 8 s when a sentence sounds unfinished, so students can pause and think aloud |

The call is created with model and voice only. The rest is applied by the sideband `RealtimeSession` on connect. The API refuses a call unless OpenAI's `session.updated` confirms `create_response: false`.

## Turn modes (`TURN_MODE`, compared in plan 0001, task 6)
| | `supervisor` (default) | `gated` |
|---|---|---|
| Who starts a reply | The model, on end of turn (`create_response: true`) | The backend, after the gate (`create_response: false`) |
| How facts reach the model | It calls `recall(question)`; the server runs the gate and returns only the allowed facts | Each `response.create` carries the allowed facts in its instructions |
| Silence, coughs, "ok" | The model calls `wait_for_user` (a no-op tool that sends no reply) | `backchannel.ts` skips the reply |
| Interruptions | `turns/interruption-guard.ts` | `turns/turn-loop.ts` |
| Latency log | `Reply … firstAudio=…ms after speech stopped` | `Turn … transcript/gate/sent/firstAudio` |

Barge-in follows `BARGE_IN` in both modes. With `BARGE_IN=words`, the supervisor-mode guard also requires the utterance to have **started while she was talking** (so the late transcript of the question she's answering can't cut her off), **≥ 2 words**, not an acknowledgement, and not mostly her own words (echo). Ignored candidates are logged as `Ignored barge-in … <reason>`.

## What's built (plan 0001, task 1)
Backend paths are relative to `apps/api/src/realtime/`.

| Piece | Where |
|---|---|
| `POST /api/realtime/calls` (offer → answer), `POST …/:sessionId/greeting`, `DELETE …/:sessionId` | `realtime.controller.ts` |
| Server-side SDP policy: exactly one active audio m-line | `sdp/sdp-policy.ts` |
| Call creation and hangup with the API key | `clients/openai-calls.client.ts` |
| Sideband transport: the SDK's WebSocket transport with its automatic interruption on `speech_started` switched off (it assumes it plays the audio itself) | `clients/sideband-transport.ts` |
| Sideband session, readiness check, cleanup on disconnect | `realtime.service.ts` |
| Turn loop: replies once the student has finished (not speaking, every committed utterance transcribed), combines fragments into one turn, cancels a stale reply, and carries an interrupted reply's question forward. Latency timings per turn. | `turns/turn-loop.ts` |
| Test persona (until the gate exists): a fact-free character for the greeting and session, plus the surface answers from the Avelios example for answering turns, mentioned only when asked. Stays in character for off-topic questions and avoids assistant phrases. | `persona/test-persona.ts` |
| Pure acknowledgements ("ok", "mhm", "I see", no question mark) get no reply (gated) and never interrupt the patient (both modes). Temporary; moves into the gate's classifier. | `turns/backchannel.ts` |
| Supervisor mode: `recall` and `wait_for_user` tools, plus a stub supervisor that matches the Avelios surface answers by keyword (stand-in for the Gate Engine) | `supervisor/` |
| Supervisor mode: word-based interruption and reply latency | `turns/interruption-guard.ts` |
| Browser: mic, audio-only `RTCPeerConnection`, playback, `remoteStream` signal for the avatar | `apps/web/src/app/core/realtime/realtime-call.ts` |
| Consultation room with a [lip-synced avatar](realtime-avatar.md) and call controls | `apps/web/src/app/features/interview/` |

The greeting is requested by the browser once its peer connection reports `connected`, so it isn't spoken into a half-open connection. It is spoken with turn detection **off** (`turns/greeting-guard.ts`); once it has played, the input buffer is cleared and turn detection switched back on. Early in a WebRTC call echo cancellation hasn't adapted, and the greeting would otherwise trigger a reply to itself.

## Latency instrumentation (every turn)
`speech_stopped` → transcript completed → gate done → `response.create` sent → first audio (`output_audio_buffer.started`)

Measured 2026-11-28 (headset, supervisor mode): first audio 360–460 ms after the student stops speaking. Each turn logs its stages relative to `speech_stopped` (`RealtimeService` log line `Turn …`). Set `REALTIME_LOG_EVENTS=true` to log the event timeline per call, with ms since call start. Targets: TBD after measuring (plan 0001, task 2).

## Open questions
- Text fallback for a loud room: TBD
