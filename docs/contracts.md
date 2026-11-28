# Shared data contracts

Types live in `packages/shared/src/`, one interface per file (`gate-decision.ts` → `GateDecision`), re-exported from `index.ts`. The package is **types only** (no build, no runtime values). The web app imports them directly; the API wraps incoming ones in `<Name>Dto implements <Name>` classes for validation. Full convention: [AGENTS.md → Code conventions](../AGENTS.md#code-conventions).

Change a contract only with the agreement of both owners.

| Contract | From → To | Fields |
|---|---|---|
| `RealtimeCallOffer` | Web → API (`POST /api/realtime/calls`) | `offerSdp`: the browser's audio-only SDP offer. Optional `avatar`: an `AvatarName` selected in the consultation. The server rejects unknown names and resolves the voice. Optional `caseId` selects an imported case or local fixture. Omission uses the configured default. |
| `RealtimeCallAnswer` | API → Web | `sessionId` (our UUID; never the OpenAI call ID), `answerSdp` |
| `CreateCaseRequest` | Web → API (`POST /api/cases`) | Name, age in years, sex, presenting complaint, hidden diagnosis, avatar, and one or more symptoms with patient answers and matching questions. Returns `PatientSummary`. |
| Case deletion | Web → API (`DELETE /api/cases/:caseId`) | Removes a catalog case from future reads and consultations. Returns 204. |
| `PatientSummary` | API → Web (`GET /api/patient`, `GET /api/cases`, `GET /api/cases/:caseId/door-note`) | `caseId`, `personaId`, `doorNote`, `avatar?`, `speaker?`; browser-safe, never case facts (`packages/shared/src/patient-summary.ts`) |
| `CaseSheet` | Case Engine → Gate / Patient Engine / Feedback | **Proposed** in [case-engine](modules/case-engine.md#case-model-proposal-to-be-agreed-with-ege-then-moved-to-packagesshared-and-docscontractsmd) (facts with fact ids, ASPE disclosure tiers, persona, fallbacks); not in `packages/shared` until Burak and Ege agree Draft types in `packages/shared/src/case-sheet.ts`. |
| `GateDecision` | Gate → Patient Engine | **Proposed** in [patient-engine](modules/patient-engine.md#the-recall-turn-critical-path) Draft types in `packages/shared/src/gate-decision.ts`. |
| `SessionState` | Patient Engine → Gate (read-only) | Draft types in `packages/shared/src/session-state.ts`; trust is never shown to the student during the interview |
| `MoodEvent` | Patient Engine → Avatar | **Proposed** in [patient-engine](modules/patient-engine.md#events-proposals-agree-in-docscontractsmd-before-building); maps to TalkingHead moods |
| `CoverageEvent` | Patient Engine → Live Coach | **Proposed** in [patient-engine](modules/patient-engine.md#events-proposals-agree-in-docscontractsmd-before-building) |
| `SessionEvent` | Patient Engine → Feedback Engine | **Proposed** in [patient-engine](modules/patient-engine.md#events-proposals-agree-in-docscontractsmd-before-building) |

The realtime call types are implemented. The others: TBD, pending section 6 of the project brief.
