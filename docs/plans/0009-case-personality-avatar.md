# 0009: Case × Personality × Avatar

**Goal:** Any case can be interviewed with any of 7 personalities and any **fitting** avatar, chosen on the door note. The facts stay identical across personalities; only behaviour, voice and face change.
**Judging criteria:** personality ("two patients with the same disease feel different"), medical consistency, working demo. · **Owners:** shared types, engine and gate: Ege. Case Engine migration (mechanical): Burak's code, needs his review. Web door note: app shell (TBD). · **Status:** done (2026-11-28). API, engine, gate, Case Engine migration and web are built; verified by 100 unit, 10 e2e and 6 web tests, plus live calls (default, anxious, chatty × Lily; Jane for a 71-year-old man → 400). Old created cases are converted on read.

## Design
| | What | Owner |
|---|---|---|
| **Case** | Clinical content: door-note demographics, facts and stages, diagnosis, **ICE** (illness-driven), who speaks (patient or mother), default personality and avatar | Case Engine |
| **Personality** | Reusable behaviour profile: tone, verbosity, recall, affect, starting trust and mood, disclosure style | Patient Engine (`engine/personality/`) |
| **Avatar** | Look and voice, plus the sex and age it fits | `apps/api/src/avatars/` (data from Burak's avatar voices) |
| **Encounter** | `{ caseId, personalityId, avatar }` for one interview, validated before the call | Patient Engine |

Decisions (2026-11-28, with Ege):
- **Strict avatar fit:** same sex as the case, age within ±15 years.
- **ICE is case-level;** personality only colours how it's said.
- **The library stays case-first;** personality and avatar are chosen on the door note.

Basis: Patient-Ψ separates the clinical model from six conversational styles, and experts rated it "more reflective of actual patients" ([arXiv 2405.19660](https://arxiv.org/html/2405.19660v3)). PatientSim varies personality independently of medical history ([arXiv 2505.17818](https://arxiv.org/html/2505.17818v2)).

## Contract changes (`packages/shared`, all draft)
- `PersonalityId` and `PersonalitySummary` (browser: id, label, description).
- `CaseSheet`: drops `personas[]` and gains:
  - `patient: { speaker?: 'mother'; ice }`
  - `defaults: { personalityId; avatar }`
- `PatientSummary`: `{ caseId, doorNote, speaker?, defaults, compatibleAvatars }`.
- `RealtimeCallOffer`: gains `personalityId?`.
- `SessionState`: `personaId` → `personalityId`; gains `avatar` and `disclosure: { surfaceFirst }`.

## Tasks
1. **Libraries.** 7 personality profiles; avatar profiles with fit and voice. Pure, with specs.
2. **Engine and gate.**
   - `start(sessionId, encounter)` resolves defaults and rejects unknown personalities or unfitting avatars (400).
   - The persona compiler builds from case plus personality.
   - Starting trust and mood come from the personality.
   - Gate modifier: `surfaceFirst` (downplaying, reserved, distrustful) never jumps stages.
   - Specs prove the facts are identical across personalities.
3. **Case Engine migration:**
   - MedQA parser, authored cases and the Avelios fixture move to the new shape.
   - Already-created local cases in the old shape are converted on read.
   - Summaries list the fitting avatars.
4. **API:** `GET /api/personalities`; the call offer carries `personalityId`; e2e tests.
5. **Web:**
   - The door note gets Personality and Avatar selects (fitting avatars only).
   - The attempt carries both into the call.
   - Feedback gets **Try again as…**

## Out of scope
- `volunteers` disclosure. Trust-gated disclosure followed in [plan 0010](0010-gate-steering.md).
- A teacher-facing Personalities page.
