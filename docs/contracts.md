# Shared data contracts

Types live in `packages/shared/src/`, one interface per file (`gate-decision.ts` → `GateDecision`), re-exported from `index.ts`. The package is **types only** (no build, no runtime values). The web app imports them directly; the API wraps incoming ones in `<Name>Dto implements <Name>` classes for validation. Full convention: [AGENTS.md → Code conventions](../AGENTS.md#code-conventions).

Change a contract only with the agreement of both owners.

| Contract | From → To | Fields |
|---|---|---|
| `RealtimeCallOffer` | Web → API (`POST /api/realtime/calls`) | `offerSdp`: the browser's audio-only SDP offer. Optional `caseId` selects a catalog case. Omission uses the configured patient. The optional `avatar` field overrides voice resolution. The practice UI uses the case persona's voice. |
| `InterviewFeedback` | API → Web (`POST /api/realtime/calls/:sessionId/finish`) | Submit student notes. The route closes the call and returns question precision, diagnosis outcome, stage coverage, and the captured transcript. |
| `RealtimeCallAnswer` | API → Web | `sessionId` (our UUID; never the OpenAI call ID), `answerSdp` |
| `CreateCaseRequest` | Web → API (`POST /api/cases`) | Name, age in years, sex, reason for visit, hidden diagnosis, avatar, `personalityId?`, and `history: CaseHistory` (an overview in plain text: presenting complaint (required), other symptoms, past history, medication, allergies, social and family history, does-not-have, patient's own view). The planner turns it into the interview sheet in the background. Returns `PatientSummary`. |
| Case deletion | Web → API (`DELETE /api/cases/:caseId`) | Removes a catalog case from future reads and consultations. Returns 204. |
| `PatientSummary` | API → Web (`GET /api/patient`, `GET /api/cases`, `GET /api/cases/:caseId/door-note`) | `caseId`, `doorNote`, `speaker?`, `defaults { personalityId, avatar }`, `compatibleAvatars`; browser-safe, never case facts; optional, not yet populated: `specialty?` (must not hint at the diagnosis), `difficulty?`, `quote?`, `estimatedMinutes?`, `task?`, `timeLimitMinutes?` (UI renders each only when present) (`packages/shared/src/patient-summary.ts`) |
| `PersonalitySummary` | API → Web (`GET /api/personalities`) | `id`, `label`, `description`, `builtIn`, `traits` (six 0–4 values), `speakingStyle`; built-ins first, then custom. Behaviour text stays server-side (`packages/shared/src/personality.ts`). `PersonalityId` is a string: a built-in id or `custom-<uuid>`. |
| `CreatePersonalityRequest` | Web → API (`POST /api/personalities`, `POST /api/personalities/preview` without label) | `label`, `description?`, `traits`, `speakingStyle` → `PersonalitySummary` (preview → `PersonalityPreview { lines }`). `DELETE /api/personalities/:id` removes a custom one (400 for built-ins, 404 unknown). Label and description never reach the voice model. |
| `RealtimeCallOffer` | Web → API (`POST /api/realtime/calls`) | `offerSdp`, `caseId?`, `personalityId?` (built-in or custom; unknown → 400), `avatar?`; an avatar that doesn't fit the case → 400 before OpenAI is contacted |
| `CaseSheet` | Case Engine → Gate / Patient Engine / Feedback | **Proposed** in [case-engine](modules/case-engine.md#case-model-proposal-to-be-agreed-with-ege-then-moved-to-packagesshared-and-docscontractsmd) (facts with fact ids, ASPE disclosure tiers, persona, fallbacks); not in `packages/shared` until Burak and Ege agree Draft types in `packages/shared/src/case-sheet.ts`. |
| `GateDecision` | Gate → Patient Engine | **Proposed** in [patient-engine](modules/patient-engine.md#the-recall-turn-critical-path) Draft types in `packages/shared/src/gate-decision.ts`; `withheld` lists facts whose deeper stage needs more trust. |
| `CasePlan` | API → Web (`GET /api/cases/:caseId/plan`, door note "Reveal the case" only) | `{ caseId, facts: [{ id, category, topic, stages, needsTrust, key, normal, present }] }`; never the diagnosis. The deliberate exception to "no case sheet in the browser" (see Decisions) |
| `MatchScores` | Patient Engine → Gate | `{ kind: 'probability' \| 'similarity', facts: Record<factId, number>, notInCase, ownView?, normal?, depth?: 'next' \| 'all' }`: Decisions API probabilities, or embedding similarity of the student's question to each fact's phrasings and to uncovered history topics; optional, without it the gate matches by word overlap (`packages/shared/src/match-scores.ts`) |
| `SessionState` | Patient Engine → Gate (read-only) | Draft types in `packages/shared/src/session-state.ts`; trust is never shown to the student during the interview |
| `MoodEvent` | API → Web (SSE `GET /api/realtime/calls/:sessionId/events`) | `{ type: 'mood', mood }`: the current mood on connect, then every change; the web maps it to TalkingHead moods. Trust is never sent. 404 for an unknown session. |
| `TurnAssessment`, `StudentSignal` | Gate → Patient Engine | `{ signals, trustDelta: -1 \| 0 \| 1, mood, reasons }` for every student turn (`packages/shared/src/turn-assessment.ts`) |
| `CoverageEvent` | Patient Engine → Live Coach | **Proposed** in [patient-engine](modules/patient-engine.md#events-proposals-agree-in-docscontractsmd-before-building) |
| `SessionEvent` | Patient Engine → Feedback Engine | **Proposed** in [patient-engine](modules/patient-engine.md#events-proposals-agree-in-docscontractsmd-before-building) |

The call, mood stream, catalog, creation, and deletion endpoints are implemented. `CoverageEvent` and `SessionEvent` are proposed.
