# 0001: Realtime voice integration

**Goal:** The student clicks "Knock and enter" in Chrome, hears the patient greet them, and every later reply is triggered by our backend after the gate. The voice model never receives the full case.
**Judging criterion:** naturalness (latency, turn-taking) and a working demo.
**Owner:** Ege Dogu Kaya (Voice Pipeline). The remote audio track is consumed by the Avatar (Burak).
**Timebox:** tracer ~3 h, remaining tasks ~4 h (estimate). · **Status:** task 1 implemented. Backend verified live against OpenAI; spoken round trip in Chrome still to be confirmed by a human. Tasks 2–5 open.

## Research
Sources were fetched on 2026-11-28. Tags: `[CITED]` = from documentation · `[VERIFIED]` = checked in this repo · `[ASSUMED]` = not confirmed, becomes an open question.

### Which technology?
| Option | Verdict | Why |
|---|---|---|
| OpenAI Realtime API (WebRTC + server sideband WebSocket) | ✅ **Use** | The only option that lets our backend trigger every reply with no extra infrastructure, in TypeScript |
| OpenAI Agents SDK JS (`@openai/agents-realtime` 0.22.0) | ✅ **Use on the backend** (chosen over a raw `ws` client, pinned to 0.22.0) | Supports exactly our pattern (`connect({ callId })`, `createResponse: false`), but per-turn replies still go through the raw `transport.sendEvent({type:'response.create'})` escape hatch. Its extras (history, handoffs, tools) duplicate our ledger and gate. It's pre-1.0 with breaking minor versions, needs zod v4, and server sideband missed browser disconnects (issue #684). Its `examples/realtime-server-controlled` is the reference we follow. Mitigations: pin the version, detect disconnects ourselves, and ignore its history. [CITED: openai.github.io/openai-agents-js/guides/voice-agents/transport, …/build; github.com/openai/openai-agents-js/issues/684; release.mdx] |
| LangChain voice agent ("sandwich": STT → LangChain agent → TTS) | Fallback | LangChain supports voice through this architecture. Its guide implements it with AssemblyAI + Cartesia over WebSockets and claims "sub-700ms latency with some STT and TTS providers". Speech-to-speech is only compared there, not integrated: `ChatOpenAI` lists audio input ❌, and `react-voice-agent` was archived on 2025-11-24. Compared with our design, the sandwich adds a hop (text LLM → TTS), loses native expressive speech, needs extra providers (Avelios only provides an OpenAI key), and leaves turn-taking and barge-in to us. Our design already gets its control benefit, because replies are backend-triggered with per-turn instructions. Use the sandwich only if task 2 shows transcript-gated S2S is too slow or drifts in persona. LangGraph stays off the critical path (feedback, verifier, case generation). [CITED: docs.langchain.com/oss/python/langchain/voice-agent (and /javascript/), github.com/langchain-ai/voice-sandwich-demo, docs.langchain.com/oss/javascript/integrations/chat/openai, github.com/langchain-ai/react-voice-agent] |
| LiveKit Agents (Node 1.11) | ❌ | Needs a LiveKit server plus a worker. Gating a realtime model requires moving turn detection into the agent, and some manual-turn features are Python-only. [CITED: docs.livekit.io/agents/logic/nodes, …/turns; github.com/livekit/agents-js] |
| Pipecat | ❌ | The server is Python only. [CITED: github.com/pipecat-ai/pipecat] |
| Vercel AI SDK realtime | ❌ | Experimental, the browser connects straight to OpenAI, and there's no documented sideband or manual responses. [CITED: ai@7 docs, 36-realtime.mdx] |

This confirms the existing Decision: voice runs on the raw Realtime API, not LangChain.

### Connection shape: change from the brief (proposed Decision)
The brief's flow is: the browser mints an ephemeral token, POSTs its SDP to OpenAI, then hands the call ID to our backend. Three problems:
- **The browser can override the session config.** "these can also be overridden by the client connection" [CITED: developers.openai.com/api/reference/resources/realtime/subresources/client_secrets/methods/create]. With a data channel the browser could also send its own `response.create` and bypass the gate. "Omitting `createDataChannel()` in browser code is not an access-control boundary" [CITED: openai-agents-js transport guide].
- **Ephemeral-key calls and the API-key sideband have broken before.** `call_id_not_found` 404s (Sep 2026, fixed 2026-09-14), and in steady state the sideband "connects only with the **same key that created the call**" [CITED: community.openai.com/t/ephemeral-keys-trigger-realtime-sideband-404-errors/1396002].
- **The server-side "unified interface" is recommended** "for simpler setup and faster connections" [CITED: developers.openai.com/api/docs/guides/realtime-webrtc].

**Proposed:** the browser sends an audio-only SDP offer to **our** backend. The backend POSTs the SDP plus session config to `/v1/realtime/calls` with the API key, returns the SDP answer, reads the call ID from the `Location` header, and opens the sideband at `wss://api.openai.com/v1/realtime?call_id=…` with the same key. The browser never holds a token, call ID or data channel. Status, mood and captions reach it over our own WebSocket gateway (`events/`). [CITED: developers.openai.com/api/docs/guides/realtime-server-controls; openai-agents-js `examples/realtime-server-controlled`]

### Realtime API facts we rely on
- **Models:** `gpt-realtime-2.1` (audio $32 in / $64 out / $0.40 cached per 1M tokens) and `gpt-realtime-2.1-mini` ($10 / $20 / $0.30). Both have a 128k context. [CITED: developers.openai.com/api/docs/pricing, …/models/gpt-realtime-2.1]
- **Manual replies:** `turn_detection: { type: "semantic_vad", create_response: false, interrupt_response: true }`. VAD keeps working but never auto-responds. Eagerness low/medium/high corresponds to 8 / 4 / 2 s max timeouts. [CITED: …/guides/realtime-conversations; client_secrets reference]
- **Per-turn facts:** `response.create.instructions` "override the Session's configuration for this Response only". So each turn's instructions must carry the whole brief: persona, allowed facts, ledger and mood. Session-level instructions can then hold **no case facts at all**. `conversation: "none"` (out-of-band) and `input` (custom context) also exist. [CITED: …/reference/resources/realtime/client-events]
- **Reasoning:** `reasoning.effort` defaults to `low`; `minimal` gives the "lowest latency". [CITED: …/guides/realtime-models-prompting]
- **Transcription is asynchronous and off by default.** It "may come before or after the Response events", and no millisecond figures are documented. The `delay` option only works with `gpt-realtime-whisper`. **Our gate waits for the transcript, so this wait is on the critical path.** [CITED: …/reference/…/server-events; …/guides/realtime-transcription]
- **Turn events:** `speech_started` → `speech_stopped` → `input_audio_buffer.committed` → `…input_audio_transcription.completed`. `output_audio_buffer.started` (first audio, WebRTC only) and `response.done` follow. [CITED: server-events reference]
- **Barge-in:** with `interrupt_response: true` over WebRTC, the server "will automatically truncate unplayed audio". [CITED: realtime-conversations]
- **Voice** "cannot be changed … once the model has responded with audio", so pick it per patient at call creation. `marin` and `cedar` are recommended. [CITED: client_secrets reference]
- **Limits:** a session lasts at most 60 min; `conversation.item.delete` exists. Changing instructions mid-session lowers the cache hit rate, so per-turn instructions will mostly be billed uncached. [CITED: realtime-conversations; …/guides/realtime-costs]

### Pitfalls
- **Firefox:** WebRTC drops on the user's second speech turn. Demo in Chrome; Safari works per reports. [CITED: community.openai.com/t/…/1380257]
- **Sideband drops during silence** because of the `ws` client's ping timeout. Configure keepalive deliberately. [CITED: community.openai.com/t/…/1368689]
- **Echo early in a session** (iOS/WebRTC) makes the model interrupt itself. Make the greeting non-interruptible and use a headset. [CITED: community.openai.com/t/…/1252805]
- **Transcription deltas can arrive in one burst** after `speech_stopped`. Use `completed`, not deltas. [CITED: community.openai.com/t/…/1148726]

### Codebase
- `apps/api` is a bare Nest 12 ESM scaffold, and `apps/web` is a bare Angular 22 shell. No `realtime/`, `events/` or `gate/` module exists yet. `packages/shared` is types-only and empty. [VERIFIED: apps/api/src, apps/web/src/app, packages/shared/src/index.ts]
- The planned locations match `AGENTS.md`: `apps/api/src/realtime/`, `apps/api/src/events/`, and `apps/web/src/app/core/realtime/`. [VERIFIED: AGENTS.md repo map]

## Must-haves
**Truths**
1. In Chrome, after "Knock and enter", the patient's greeting plays.
2. After each student turn the patient replies, and the reply is only ever triggered by our backend.
3. Outbound events to OpenAI never contain case facts beyond that turn's allowed set. This is visible in a debug log of every sent event.
4. Each turn logs timestamps for `speech_stopped` → transcript completed → gate done → `response.create` sent → first audio.
5. Interrupting the patient stops it mid-sentence, and the conversation continues.
6. The browser never receives an OpenAI key, token or call ID.

**Artifacts**
- `apps/api/src/config.ts`: env vars, read once.
- `apps/api/src/realtime/`: `realtime.module.ts`, `realtime.controller.ts` (`POST /realtime/calls`, SDP in and SDP out), `realtime.service.ts` (call lifecycle and turn loop), `openai-calls.client.ts` (HTTP call creation), and a sideband `RealtimeSession` from `@openai/agents-realtime` attached by `callId`, plus `turn-latency.ts`.
- `apps/api/src/events/`: a gateway that pushes status to the browser (task 3).
- `apps/web/src/app/core/realtime/`: a service holding the RTCPeerConnection and mic, exposing the remote `MediaStream` and status signals.
- `apps/web/src/app/features/interview/`: a minimal page with the "Knock and enter" button.
- `packages/shared`: browser-facing event types (e.g. session status). **This is a contract change.**
- `.env.example`: add the transcription model, voice and other variables actually used.

**Key links**
- Browser SDP → `POST /realtime/calls` → OpenAI `/v1/realtime/calls` → answer back to the browser.
- `Location` call ID → sideband `ws` opened with the same key.
- Sideband `transcription.completed` → `TurnHandler` (the stub gate for now, Patient Engine later) → instructions → `response.create`.
- Remote audio track → `core/realtime` service → playback now, and the avatar's HeadAudio later (Burak).
- Sideband events → `events/` gateway → UI status.

## Tasks
1. **Tracer: one spoken round trip.**
   - **Files:** `config.ts`, `realtime/*`, `core/realtime/realtime.service.ts`, `features/interview` (button only).
   - **Action:**
     - The browser creates an audio-only `RTCPeerConnection` with the mic (echo cancellation on) and POSTs the offer to `/realtime/calls`.
     - Nest creates the call with session config (semantic VAD, `create_response: false`, `interrupt_response: true`, transcription on, voice) and returns the answer.
     - Nest attaches the sideband and sends a greeting `response.create`.
     - On each `transcription.completed`, it calls a stub `TurnHandler` that returns fixed persona instructions with no case facts, then sends `response.create`.
     - Use `gpt-realtime-2.1-mini` while developing.
   - **Verify:** hear the greeting in Chrome, answer, and hear a reply. The API log shows the call ID, the sideband connected, and one `response.create` per turn.
   - **Done:** committed, `voice-pipeline.md` updated to what was built, and the Decisions rows applied if approved.
2. **Latency log and transcription choice.**
   - **Action:** log the five timestamps from truth 4 per turn. Run 10 scripted turns each with 2 transcription models (`gpt-realtime-whisper` with `delay: minimal` vs `gpt-4o-mini-transcribe`), and compare `reasoning.effort` `minimal` vs `low`.
   - **Verify:** a table of median and p90 per stage.
   - **Done:** the defaults are chosen and the numbers recorded in `LEARNINGS.md` and `voice-pipeline.md`.
3. **Status to the browser.**
   - **Action:** an `events/` gateway that pushes connecting / listening / patient-speaking / ended / error, with types in `packages/shared` (agreed with Burak).
   - **Verify:** the UI state follows the conversation.
   - **Done:** `contracts.md` updated.
4. **Barge-in and greeting guard.** *Partly done:* the turn loop now waits until the student has finished, combines split utterances, and drops stale replies, and eagerness defaults to `low`. Noise robustness: `interrupt_response: false`, with interruption on the student's words (partial transcripts) and input noise reduction. Still open: the greeting guard, keepalive and disconnect cleanup, and confirming that playback events reach the sideband.
   - **Action:** check that auto-truncation works. Make the greeting non-interruptible (e.g. turn detection off until `output_audio_buffer.stopped`). Add sideband keepalive and clean up the call when the browser disconnects.
   - **Verify:** interrupting mid-sentence stops the patient, and silence for 2+ minutes keeps the session alive.
6. **Spike: supervisor mode vs gated mode.** *Decided 2026-11-28: supervisor mode (Decisions table); gated mode removed.* In supervisor mode the model replies on its own (`create_response: true`) and gets facts only from a server-side `recall` tool that runs the gate, as in OpenAI's Chat-Supervisor pattern (github.com/openai/openai-realtime-agents). Silence and acknowledgements use OpenAI's documented `wait_for_user` no-op tool.
   - **Turn-taking profile now matches OpenAI's demo:** `server_vad` with a raised threshold, OpenAI-owned barge-in (`BARGE_IN=server`), and a greeting guard against echo at call start. Our word-based barge-in stays available as `BARGE_IN=words`.
   - **First measurement (2026-11-28, headset, supervisor mode, `BARGE_IN=server`, `server_vad` 0.8/700 ms):** first audio 360–460 ms after the student stopped speaking (3 turns), no false interruptions, clean greeting. On laptop speakers the same setup interrupted itself through echo, so use a headset for the demo.
   - **Compare on the same questions:** reply latency (`Reply …` vs `Turn …` log lines); whether the patient ever states a medical fact without a `Recall …` log line; how she handles "ok", coughs and interruptions; how natural she feels.
   - **Decide:** record the winner in the Decisions table and delete the other mode, i.e. `turn-loop.ts` or `interruption-guard.ts` plus `supervisor/`.
5. **Event audit log.**
   - **Action:** log every outbound sideband event in dev.
   - **Verify:** with a fixture case, no fact outside the turn's allowed set appears (truth 3).

## Out of scope
- The real gate, ledger, trust/mood and prompt composer: separate plans (Gate Engine, Patient Engine). The tracer uses a stub `TurnHandler`.
- Avatar lip sync: Burak. This plan only exposes the remote `MediaStream`.
- A text fallback for a loud room, and Safari/iOS tuning.
- SDK guardrails, tools and handoffs: unused for now. We revisit guardrails when building the verifier.

## Open questions / risks
- **Transcription latency is undocumented** and sits on the critical path. Task 2 measures it. If it's too slow, the fallback is to start the gate on transcription deltas, or to try `gpt-realtime-whisper` with `delay: minimal`.
- **[ASSUMED] Instructions don't persist:** per-response `instructions` don't stay in conversation history (implied, not stated). Check in the task 5 audit by inspecting `conversation.item.*` events.
- **[ASSUMED] Personality consistency:** keeping the persona when session instructions are minimal and the full persona arrives per response. Check in the tracer.
- **Resolved, SDK config on attach:** `connect({ callId })` sends its own `session.update`, so all config lives on the `RealtimeSession`. A live call confirmed `create_response: false` in `session.updated`. [VERIFIED: live call 2026-11-28, `realtime.service.ts` readiness check]
- **[ASSUMED] SDK tracking:** whether replies sent through `transport.sendEvent` appear in the SDK's history and guardrails. This matters only if we later use its guardrails for the verifier.
- **Cost:** per-turn instructions are mostly uncached. Develop on mini, demo on `gpt-realtime-2.1`, and log usage from `response.done`.
- **Latency target:** TBD. Measure first (task 2), then set it.
