# Architecture

## Core idea
A realtime speech-to-speech model (OpenAI GPT Realtime) handles the voice, but **it never sees the full case**. Before every reply, a server-side **disclosure gate** decides which facts the patient may say. Only those facts reach the voice model. Selective disclosure and consistency are therefore enforced by construction, not by instruction.

## System overview (TBD)
```
Browser (Angular)                         Backend (NestJS)                     OpenAI
┌───────────────────────┐   ephemeral   ┌─────────────────────────┐
│ mic ── WebRTC ────────┼───token───────┤ realtime/               │
│   ▲                   │               │   sideband WebSocket ───┼──► GPT Realtime
│   └─ patient voice ◄──┼──── WebRTC ───┼─────────────────────────┼─── (same session)
│ 3D avatar (lip-sync)  │               │ engine/ ─► gate/ (pure) │
│ coach panel, captions │◄─ WebSocket ──┤ events/ (mood, coverage)│
└───────────────────────┘               │ case/  coach/  feedback/│
                                        │ session-log/            │
                                        └─────────────────────────┘
```

## Decisions
Cross-cutting choices and why. Agents: don't reverse one of these without the user's agreement. When a decision changes, edit its row and note what replaced it.

| Decision | Why | Rejected alternative |
|---|---|---|
| The voice model never sees the full case. A server-side gate picks the facts allowed each turn. | Selective disclosure and consistency are enforced by construction, not by instruction | Full case in the prompt with instructions to withhold |
| `create_response: false`, so the backend triggers every reply after the gate | The gate must decide before the patient speaks | Model replies automatically on end of turn |
| The gate is a pure, deterministic function | Rules are applied in code, so they're testable without audio or API calls | LLM decides what to reveal |
| The prompt composer is plain code, no LLM | It sits on the critical path, where latency matters | LLM-written per-turn instructions |
| The verifier runs off the critical path | Latency | Verifying before audio starts |
| Voice uses the OpenAI Realtime API directly (WebRTC + sideband WebSocket), not LangChain | LangChain is used for text-LLM workflows only | Routing voice through LangChain |
| The backend controls the Realtime session with the OpenAI Agents SDK (`@openai/agents-realtime`, pinned to an exact version): a server `RealtimeSession` attached by `callId`, with gated replies sent through `session.transport.sendEvent({ type: 'response.create' })`. Our ledger stays the source of truth; the SDK's own history is not relied on. | Maintained by OpenAI; its `realtime-server-controlled` example matches our connection shape | A raw `ws` client (same control, less code, but we'd own all the plumbing) |
| A long-lived NestJS server (Railway, future) | WebSocket sessions; no serverless cold starts | Serverless functions |
| Avatar uses TalkingHead + HeadAudio | Lip sync is driven by the audio stream | TBD |
| npm workspaces monorepo with `packages/shared` contracts | One set of types for api and web | TBD |
| Hand-written cases live in `data/cases/*.json` as seed data. The Case Engine loads them into the database, and the app reads cases only from the database. | Demo patients are reviewed and versioned like code; tests and evals load the JSON directly without a database; demo patients survive an empty database | Cases only in the database; reading JSON and database side by side at runtime |

### Open decisions
| Topic | Status |
|---|---|
| Database (likely Postgres) | TBD |
| ORM / query layer | TBD |
| What gets persisted besides cases (session logs, feedback?) | TBD |
| Seeding mechanism (on startup vs. a seed command) | TBD |
| UI component library / styling approach | TBD |

When one is decided, move it into the Decisions table and add any env vars (e.g. a connection URL) to `.env.example` and the env var list below.

## Modules
| Module | Owner | Code | Doc |
|---|---|---|---|
| Voice Pipeline | Ege Dogu Kaya | `apps/api/src/realtime/`, `apps/web/src/app/core/` | [voice-pipeline](modules/voice-pipeline.md) |
| Patient Engine | Ege Dogu Kaya | `apps/api/src/engine/` | [patient-engine](modules/patient-engine.md) |
| Gate Engine | Ege Dogu Kaya | `apps/api/src/gate/` | [gate-engine](modules/gate-engine.md) |
| Live Coach (add-on) | Ege Dogu Kaya | `apps/api/src/coach/` | TBD |
| Case Engine | Burak Ayaz | `apps/api/src/case/` | TBD |
| Realtime 3D Avatar | Burak Ayaz | `apps/web/src/app/core/` (avatar), `apps/web/src/assets/` | TBD |
| Feedback Engine | Burak Ayaz | `apps/api/src/feedback/` | TBD |
| Angular screens / app shell | TBD | `apps/web/src/app/features/` | TBD |
| Evaluation + Inspector view | TBD | `data/evals/` | TBD |

## Data flow per turn
1. The student speaks. GPT Realtime runs semantic VAD and transcribes the turn.
2. The backend receives the transcript via the sideband connection.
3. The Patient Engine updates trust and mood and calls `gate.decide(caseSheet, sessionState, utterance)`.
4. The prompt composer (plain code) builds the per-turn instructions from the `GateDecision`.
5. The backend sends `response.create`. Voice streams to the browser over WebRTC and the avatar lip-syncs.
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
- **Frontend:** Angular 22 (TypeScript, standalone components, Vitest)
- **Text-LLM workflows:** LangChain + LangGraph JS (`@langchain/langgraph`, `@langchain/openai`)
- **Voice:** OpenAI Realtime API over WebRTC (browser) plus a sideband WebSocket (backend). Not routed through LangChain.
- **Avatar:** TalkingHead (`@met4citizen/talkinghead`, three.js) + HeadAudio (`@met4citizen/headaudio`, audio-driven lip sync)
- **Monorepo:** npm workspaces; `packages/shared` holds contract types only (no build), imported with `import type` by both apps
- **Deployment (future):** Railway, long-lived services with no serverless cold starts

## Environment variables (server only)
`OPENAI_API_KEY`, `OPENAI_REALTIME_MODEL`, `OPENAI_TEXT_MODEL`, `OPENAI_EMBEDDING_MODEL`, `PORT`, `WEB_ORIGIN`. Others: TBD.
The browser only ever receives a short-lived ephemeral token.
