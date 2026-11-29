# Architecture

## Core idea
A realtime speech-to-speech model (OpenAI GPT Realtime) handles the voice, but **it never sees the full case**. Before every reply, a server-side **disclosure gate** decides which facts the patient may say. Only those facts reach the voice model. Selective disclosure and consistency are therefore enforced by construction, not by instruction.

## System overview (TBD)
```
Browser (Angular)                     Backend (NestJS)                          OpenAI
┌──────────────────────┐ SDP offer   ┌─────────────────────────┐ create call (API key)
│ mic, RTCPeerConnection├────────────►│ realtime/               ├──────────► /v1/realtime/calls
│ (audio only)         │◄────────────┤                         │
│                      │ SDP answer  │  sideband (Agents SDK) ─┼──────────► GPT Realtime
│ patient voice ◄──────┼─────────── WebRTC media, direct ──────┼─────────── (same call)
│ 3D avatar (lip-sync) │             │ engine/ ─► gate/ (pure) │
│ coach, captions      │◄─ SSE ──────┤ mood stream (realtime/) │
└──────────────────────┘             │ case/ coach/ feedback/  │
                                     │ session-log/            │
                                     └─────────────────────────┘
```

## Decisions
Cross-cutting choices and why. Agents: don't reverse one of these without the user's agreement. When a decision changes, edit its row and note what replaced it.

| Decision | Why | Rejected alternative |
|---|---|---|
| The voice model never sees the full case. A server-side gate picks the facts allowed each turn. | Selective disclosure and consistency are enforced by construction, not by instruction | Full case in the prompt with instructions to withhold |
| The model replies on its own (`create_response: true`) and gets facts **only** through a server-side `recall` tool that runs the gate (OpenAI's Chat-Supervisor pattern); silence and acknowledgements use a `wait_for_user` no-op tool | Native turn-taking, 360–460 ms to first audio and instant small talk, while the voice model still only receives allowed facts. Whether it calls `recall` is enforced by instruction plus the verifier | Backend-triggered replies after the gate (`create_response: false`, "gated mode"): disclosure by construction, but every reply waits for the transcript and turn-taking was fragile (plan 0001, task 6) |
| The gate is a pure, deterministic function | Rules are applied in code, so they're testable without audio or API calls | LLM decides what to reveal |
| The prompt composer is plain code, no LLM | It sits on the critical path, where latency matters | LLM-written per-turn instructions |
| The verifier runs off the critical path | Latency | Verifying before audio starts |
| Voice uses the OpenAI Realtime API (WebRTC + sideband WebSocket) | One fewer hop than a STT → LLM → TTS pipeline, native expressive speech, built-in turn-taking; backend-triggered replies keep the control | LangChain's "sandwich" voice architecture; LiveKit Agents, Deepgram Voice Agent, ElevenLabs Agents, TEN (see [plan 0002](plans/0002-voice-stack-evaluation.md); LiveKit is the fallback spike) |
| Calls are created server-side: the browser sends an audio-only SDP offer to our API, which creates the call with the API key (`/v1/realtime/calls`) and attaches the sideband with the same key. The browser never holds a token, call ID or data channel. | Clients can override ephemeral-token session config and could trigger replies past the gate; same-key sideband is the documented happy path | Browser mints an ephemeral token and connects itself (the original brief) |
| No LangChain/LangGraph. Text-LLM calls (gate classification, verifier, feedback, case generation) use the official `openai` SDK with structured outputs. | Every use is a single call or a short sequence; fewer deps and layers; latency on the gate path | LangChain + LangGraph (revisit if a genuinely branching, multi-step workflow appears) |
| The backend controls the Realtime session with the OpenAI Agents SDK (`@openai/agents-realtime`, pinned to an exact version): a server `RealtimeSession` attached by `callId`, with gated replies sent through `session.transport.sendEvent({ type: 'response.create' })`. Our ledger stays the source of truth; the SDK's own history is not relied on. Its automatic interruption is disabled by a transport subclass, because the turn loop owns interruptions. | Maintained by OpenAI; its `realtime-server-controlled` example matches our connection shape | A raw `ws` client (same control, less code, but we'd own all the plumbing) |
| A long-lived NestJS server (Railway, future) | WebSocket sessions; no serverless cold starts | Serverless functions |
| Avatar uses TalkingHead + HeadAudio | Lip sync is driven by the audio stream | TBD |
| Angular uses Spartan (shadcn-style helm components copied into `apps/web/src/app/shared/ui/`, on `@spartan-ng/brain` primitives) with Tailwind 4 and Lucide icons; theme tokens in `src/tailwind.css` use the Ninti palette (2026-11-28) | MIT and owned in-repo, so no license gate; supports Angular 22 | PrimeNG 22 / primeicons (now commercial PrimeUI: an "Invalid PrimeUI License" banner without a key, and the license forbids removing it); Angular Material (Material look); a free PrimeUI Community key (proprietary, annual renewal) |
| npm workspaces monorepo with `packages/shared` contracts | One set of types for api and web | TBD |
| **The gate steers with two pure functions:** `assess` on every student transcript (trust ±1, mood) and `decide` on every `recall` (facts, trust-gated stages). The engine applies both; mood reaches the avatar over SSE ([plan 0010](plans/0010-gate-steering.md)) | Empathy or judgement during small talk counts too; both stay deterministic and testable; SSE is one-way and needs no new dependency | Steering only inside `recall` (misses non-medical turns); letting the voice model track its own mood (drifts, untestable); a WebSocket gateway (two-way not needed yet) |
| **One router call per student turn does the judging; code keeps only guarantees:** a Decisions API call (`gpt-6-luna`) with the whole case (incl. diagnosis and own view), what was told and the last 4 turns decides which fact answers (or own view, a normal answer, nothing), how much to reveal (next step or all), and the student's manner (empathy, judgement, jargon, summary). Code enforces trust gates, surface-first personalities, the ledger, and that the voice model only gets released text ([spike 002](../spikes/002-decisions-disclosure/README.md)) | Hand-written layers (regex signals, embeddings, anchors, thresholds, validators, reviewer) each produced false results in live tests; one model with full context judged better. p50 about 275 ms, started when the transcript arrives | Rules and embeddings (brittle); giving the voice model the full case (breaks the core invariant, can't guarantee withholding) |
| **Teacher "Reveal the case" on the door note:** `GET /api/cases/:id/plan` returns the planned facts and tags (never the diagnosis), fetched only on click; the blurred rows before it are placeholders | Makes the planned interview visible and the door note fuller, without putting the case in the student flow | Shipping the plan with the door note and blurring it (readable in dev tools) |
| **Interview sheets are planned offline by a reasoning model; matching is by meaning:** a case (form or MedQA row) is only an overview; `gpt-5.5` turns it once into an interview sheet (split facts, stages, trust gates, key facts, about 12 phrasings each), validated (verbatim source quote, no diagnosis words) and stored. The Patient Engine scores each question against the phrasings with embeddings plus "not in case" anchors and passes the scores to the pure gate ([spike 001](../spikes/001-case-interview-planner/README.md)) | One question per fact was fragile (42% on held-out phrasings); planned sheet + embeddings + anchors reached 92% with no invented facts. No LLM in the turn loop; scoring takes about 180 ms and falls back to word overlap after 500 ms | A model deciding reveals live each turn (latency, drift, untestable); more hand-written triggers (doesn't scale); embeddings without anchors (answers out-of-case questions with the nearest wrong fact) |
| **Personalities are trait sets, compiled by plain code:** custom personalities are six 0–4 traits plus a speaking style, compiled into the same profile as the 7 handwritten built-ins; the teacher's free text never reaches the voice model ([plan 0012](plans/0012-custom-personalities.md)) | Teachers can make their own without prompt-injection or invented-fact risk; the engine and gate treat built-in and custom alike | Free-text persona prompts (unsafe, untestable); generating behaviour with an LLM (drift, cost) |
| **Case × Personality × Avatar:** a case holds clinical content (facts, demographics, ICE, who speaks); 7 reusable personalities hold behaviour (tone, verbosity, starting trust and mood, `surfaceFirst` disclosure); avatars hold look and voice and must fit the case's sex and age (±15 years, or the mother's for infants). The student picks personality and avatar on the door note ([plan 0009](plans/0009-case-personality-avatar.md)) | Any case can show "two patients with the same disease feel different"; the gate keeps facts identical across personalities (tested) | Personas embedded per case; attaching cases to avatars (inverts the case-first flow and ignores that age and sex are medical facts) |
| Seed cases live in `data/cases/planned/*.json` (one planned sheet per avatar, 7 in all). At startup the Case Engine inserts any missing seed into the database; the app then reads cases only from the database. A deleted seed stays deleted (soft delete) | Demo patients are reviewed and versioned like code and survive an empty database | Cases only in the database; reading JSON and database side by side at runtime |
| **Postgres through TypeORM** (`@nestjs/typeorm`, hand-written migrations run at startup, `synchronize` off). Case sheets, custom personalities and finished interviews are stored as JSONB rows (`cases`, `personalities`, `interviews`). Without `DATABASE_URL` the repositories keep everything in memory (tests, quick runs) | Persistence for deployment (Railway: Postgres + API + web); JSONB because the gate and planner work on whole sheets; one Nest-native ORM the team knows | File storage (lost on redeploy, one machine); normalised case tables (no reader needs them); Drizzle or raw `pg` (the team chose TypeORM) |
| **Cases and personalities are cached in memory, written through to Postgres** | A call start looks up the case and personality; a database round trip there would add latency on a judged path. Holds for one API instance | Reading Postgres on every lookup; a shared cache (Redis) for several instances |

### Open decisions
| Topic | Status |
|---|---|
| Case authoring: hybrid (hand-written seeds + schema-constrained LLM generation + validators + critic + teacher review) | Proposed in [case-engine](modules/case-engine.md), pending Burak |

When one is decided, move it into the Decisions table and add any env vars (e.g. a connection URL) to `.env.example` and the env var list below.

## Modules
| Module | Owner | Code | Doc |
|---|---|---|---|
| Voice Pipeline | Ege Dogu Kaya | `apps/api/src/realtime/`, `apps/web/src/app/core/` | [voice-pipeline](modules/voice-pipeline.md) |
| Patient Engine | Ege Dogu Kaya | `apps/api/src/engine/` | [patient-engine](modules/patient-engine.md) |
| Gate Engine | Ege Dogu Kaya | `apps/api/src/gate/` | [gate-engine](modules/gate-engine.md) |
| Live Coach (add-on) | Ege Dogu Kaya | `apps/api/src/coach/` | TBD |
| Case Engine | Burak Ayaz | `apps/api/src/case-engine/` | [case-engine](modules/case-engine.md) |
| Realtime 3D Avatar | Burak Ayaz | `apps/web/src/app/core/avatar/`, `apps/web/public/avatars/` | [realtime-avatar](modules/realtime-avatar.md) |
| Feedback Engine | Burak Ayaz | `apps/api/src/feedback/` | [feedback-engine](modules/feedback-engine.md) |
| Angular screens / app shell | TBD | `apps/web/src/app/features/` | [frontend](modules/frontend.md) |
| Evaluation + Inspector view | TBD | `data/evals/` | TBD |

**Storage:** Postgres (`DATABASE_URL`, optional `DATABASE_SSL=true`) through TypeORM; `apps/api/src/database/` holds the module and migrations. Tables: `cases` (Case Engine), `personalities` (Patient Engine), `interviews` (Interviews module). The library is 7 seed cases, one per avatar, plus created cases. The catalog and consultation use browser-safe patient summaries; the gate handles disclosure for all cases.

**Interviews:** `POST /api/realtime/calls/:id/finish` evaluates the call and stores an `InterviewRecord` (door note snapshot, personality, coverage, communication moments, notes, feedback with transcript). `GET /api/interviews` lists them newest first, `GET /api/interviews/:id` returns one, and `GET /api/interviews/transcripts.xlsx` / `:id/transcript.xlsx` export transcripts as Excel.

**Local:** `docker-compose.yml` runs only Postgres (`make db`); the API and web app run with `make api` / `make web`.

**Deployment (Railway):** one service plus Railway Postgres. The root `Dockerfile` builds the API and the Angular app; the API serves the build from `WEB_DIST` with an `index.html` fallback for app routes (`serve-web.ts`), so the browser talks to one origin. `railway.json` sets the Dockerfile builder and the `/api/health` check. Service variables: `OPENAI_API_KEY`, `DATABASE_URL` (reference to the Postgres service), plus any optional ones from `.env.example`.

## Data flow per turn
1. The student speaks. GPT Realtime runs semantic VAD and transcribes the turn.
2. The backend receives the transcript via the sideband connection.
3. On every transcript the Patient Engine applies `gate.assess` (trust, mood). On `recall` it calls `gate.decide(caseSheet, sessionState, utterance)`.
4. The `recall` envelope (plain code) turns the `GateDecision` into the tool output; the model replies from it (`create_response: true`, supervisor mode).
5. Voice streams to the browser over WebRTC and the avatar lip-syncs. A mood change re-sends the instructions and reaches the avatar over SSE.
6. Off the critical path: the verifier checks the reply, the ledger updates, and `MoodEvent`, `CoverageEvent` and `SessionEvent` are emitted.
7. At session end, the session log goes to the Feedback Engine.

## Cross-owner contracts (agree on day one)
| Contract | From → To |
|---|---|
| `CaseSheet` | Case Engine → Gate / Patient Engine |
| audio track + `MoodEvent` | Voice / Patient Engine → Avatar |
| `SessionEvent` log | Patient Engine → Feedback Engine |

Field definitions: [contracts.md](contracts.md) (TBD).

## Tech stack
- **Backend:** NestJS 12 (TypeScript, ESM, Vitest), a long-lived server with WebSocket support
- **Frontend:** Angular 22 (TypeScript, standalone components, Vitest) with Spartan UI on Tailwind 4
- **Text-LLM calls:** official `openai` SDK (structured outputs, embeddings)
- **Voice:** OpenAI Realtime API over WebRTC (browser) plus a sideband WebSocket (backend) via the OpenAI Agents SDK
- **Avatar:** TalkingHead (`@met4citizen/talkinghead`, three.js) + HeadAudio (`@met4citizen/headaudio`, audio-driven lip sync)
- **Monorepo:** npm workspaces; `packages/shared` holds contract types only (no build), imported with `import type` by both apps
- **Deployment (future):** Railway, long-lived services with no serverless cold starts

## Environment variables (server only)
Defined in `.env.example` at the repo root and read only by `AppConfig` (`apps/api/src/config/app-config.ts`): `OPENAI_API_KEY` (required), `PATIENT_CASE_ID`, `PATIENT_PERSONALITY_ID`, `OPENAI_REALTIME_MODEL`, `OPENAI_TRANSCRIPTION_MODEL`, `OPENAI_TRANSCRIPTION_DELAY`, `OPENAI_REALTIME_REASONING_EFFORT`, `TURN_DETECTION`, `VAD_THRESHOLD`, `VAD_SILENCE_MS`, `OPENAI_TURN_EAGERNESS`, `BARGE_IN`, `OPENAI_NOISE_REDUCTION`, `REALTIME_LOG_EVENTS`, `PORT`. Planned: `OPENAI_TEXT_MODEL`, `OPENAI_EMBEDDING_MODEL`. In development the Angular dev server proxies `/api` to the API, so no CORS setup is needed.
The browser sends the encounter (case, personality, avatar) chosen on the door note in the SDP offer. The API rejects avatars that don't fit the case and uses the avatar's voice. The default consultation uses the configured case and its default personality.

The browser never receives a key, token or call ID: calls are created server-side (see Decisions).
