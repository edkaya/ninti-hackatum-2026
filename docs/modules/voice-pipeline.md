# Voice Pipeline

**Owner:** Ege Dogu Kaya · **Code:** `apps/api/src/realtime/`, `apps/web/src/app/core/` (realtime service)

Connects the browser to OpenAI GPT Realtime over WebRTC. The backend joins the same session through a sideband WebSocket so it can steer it. Voice traffic does **not** go through LangChain. The backend side uses the OpenAI Agents SDK (`@openai/agents-realtime`, pinned); see Decisions in [architecture](../architecture.md). Planned rework of the connection flow: [plan 0001](../plans/0001-realtime-voice-integration.md).

## Turn loop
1. **Connect.** The student clicks "Knock and enter". The browser resumes its audio context (this needs a user gesture), gets the microphone with echo cancellation on, requests an ephemeral token from the backend, and opens a WebRTC connection to GPT Realtime. It sends the call ID that OpenAI returns to the backend, which joins via the sideband WebSocket.
2. **Patient greets.** The backend sends `response.create` with a greeting instruction, and the session timer starts.
3. **Student speaks.** GPT Realtime detects speech (semantic VAD) and the end of the turn, then transcribes it.
4. **Gate decides.** The backend passes the transcript to the [Gate Engine](gate-engine.md), which returns the facts allowed this turn and the mood.
5. **Patient replies.** The backend sends `response.create` with only the allowed facts. Voice streams to the browser over WebRTC, and the avatar lip-syncs to it.
6. **Check and log.** On `response.done`, the verifier checks what was said, updates the ledger and logs the turn (see [Patient Engine](patient-engine.md)).
7. **Repeat** steps 3–6. If the student interrupts, the patient stops mid-sentence and the loop restarts at step 3.
8. **End.** The student ends the consultation, the connection closes, and the session log goes to the Feedback Engine.

## Session config
| Setting | Value |
|---|---|
| Turn detection | semantic VAD |
| `create_response` | `false`, because the gate triggers every reply |
| `interrupt_response` | `true` |
| Input transcription | on, fastest delay setting |
| Voice | chosen per patient at session start |

## Latency instrumentation (every turn)
`speech_stopped` → transcript completed → gate done → `response.create` sent → first audio (`output_audio_buffer.started`)

Log every stage timestamp. Targets: TBD.

## Open questions
- Exact model and voice IDs: TBD (`OPENAI_REALTIME_MODEL`)
- Text fallback for a loud room: TBD
