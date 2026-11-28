# Shared data contracts

Types live in `packages/shared/src/`, one interface per file (`gate-decision.ts` → `GateDecision`), re-exported from `index.ts`. The package is **types only** (no build, no runtime values). The web app imports them directly; the API wraps incoming ones in `<Name>Dto implements <Name>` classes for validation. Full convention: [AGENTS.md → Code conventions](../AGENTS.md#code-conventions).

Change a contract only with the agreement of both owners.

| Contract | From → To | Fields |
|---|---|---|
| `RealtimeCallOffer` | Web → API (`POST /api/realtime/calls`) | `offerSdp`: the browser's audio-only SDP offer. Optional `avatar`: an `AvatarName` selected in the consultation. Optional `caseId`: resolves the draft case and takes precedence over the avatar field. The server rejects unknown names and case IDs |
| `RealtimeCallAnswer` | API → Web | `sessionId` (our UUID; never the OpenAI call ID), `answerSdp` |
| `CaseSummary`, `CaseDoorNote` | Case Engine → browser | `GET /api/cases` and `GET /api/cases/:id/door-note`. Safe draft preview fields and optional avatar |
| `CaseSheet` | Case Engine → Gate / Patient Engine / Feedback | **Proposed** in [case-engine](modules/case-engine.md#case-model-proposal-to-be-agreed-with-ege-then-moved-to-packagesshared-and-docscontractsmd) (facts with fact ids, ASPE disclosure tiers, persona, fallbacks); not in `packages/shared` until Burak and Ege agree |
| `GateDecision` | Gate → Patient Engine | TBD (allowed facts, mood, reasons) |
| `MoodEvent` | Patient Engine → Avatar | TBD |
| `CoverageEvent` | Patient Engine → Live Coach | TBD |
| `SessionEvent` | Patient Engine → Feedback Engine | TBD |

Realtime call and case preview types are implemented. The server-only `Case` draft is local to the Case Engine. Full case data is available only through the opt-in local debug route.
