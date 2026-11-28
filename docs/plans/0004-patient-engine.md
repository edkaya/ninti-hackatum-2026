# 0004: Patient Engine

**Goal:** A student interviews a case-driven patient whose personality comes from the case, who reveals facts stage by stage only when asked (sensitive ones only after rapport), whose mood shows in her voice and on the avatar, and whose every turn is logged for feedback.
**Judging criteria:** medical consistency, personality (two patients with the same disease feel different), naturalness. · **Owner:** Ege Dogu Kaya (Gate is also Ege's; Case Engine and Avatar are Burak's) · **Timebox:** ~1.5 days (estimate) · **Status:** tasks 1, 2, 3 and 6 done (2026-11-28; tasks 2–3 via [plan 0010](0010-gate-steering.md)); tasks 4–5 open. Trust is never shown to the student during the interview, only in feedback.

Design and research: [docs/modules/patient-engine.md](../modules/patient-engine.md). Case model: [docs/modules/case-engine.md](../modules/case-engine.md) (proposal).

## Must-haves
**Truths**
1. Switching the persona of the same case (downplaying vs anxious) audibly changes how she talks, while her facts stay identical.
2. "Do you smoke?" gets stage 1 ("now and then"). A follow-up after rapport gets stage 2. The same follow-up asked judgementally does not.
3. A question about something not in the case gets the case's fallback, never an invented fact.
4. The avatar's mood changes when her mood changes (e.g. relieved after empathy).
5. Every turn appears in the session log with trust, revealed fact ids and latency. A patient utterance that states an unreleased fact is flagged.
6. The voice model never receives facts the gate didn't release. That's checked by the outbound event audit (plan 0001, task 5) and the verifier.

**Key links**
- `caseId` (web) → `RealtimeCallOffer` → `EngineService.start` → `CaseSheet` → persona compiler → session instructions and voice.
- Student transcript → signals → trust/mood → `SessionState`.
- `recall` → `Gate.decide` → `applyDecision` → envelope → tool output.
- Patient transcript → verifier → `SessionEvent` (+ correction item).
- Mood change → `MoodEvent` → `events/` gateway → TalkingHead `setMood`.

## Tasks
1. **Tracer: one case-driven recall, end to end.** *Done:* `engine/`, `gate/decision/`, `data/cases/avelios-fatigue.json`, draft shared types; `realtime/persona`, `realtime/supervisor` and gated mode removed. Verified by unit tests and `engine.service.spec.ts` (engine + gate through the real `recall` tool) plus live calls for both personas. Still to check by ear.
   - **Files:** `engine/` skeleton (module, service, `state/`, `persona/`, `recall/`); a fixture `CaseSheet` in the proposed format for the Avelios case with two personas; realtime wired to `EngineService`.
   - **Action:**
     - The persona compiler replaces `test-persona.ts`.
     - The recall handler replaces `supervisor/stub-supervisor.ts`, using a **minimal gate**: keyword triggers, disclosure tier and stages, no trust yet.
     - The JSON envelope with `already_told_the_doctor`.
     - Default `caseId` from config until the web app sends one.
   - **Verify:** unit tests for the compiler (no facts in the instructions), the envelope, `applyDecision` and the stages. A live call: "Do you smoke?" twice gives stage 1, then stage 2.
   - **Done:** `realtime/persona` and `realtime/supervisor` deleted; docs updated.
2. **Trust and behaviour signals.**
   - **Action:** `signals/` rules (open questions, empathy phrases, judgemental phrasing, jargon lexicon); `trust.ts` (±1, no decay); the gate honours `minTrust`.
   - **Verify:** tests for truth 2; by ear, a judgemental follow-up gets less.
3. **Mood → voice and avatar.**
   - **Action:** `mood.ts` (derived from persona baseline, trust and events); `delivery` in the envelope; `session.update` only on mood change; `MoodEvent` through a new `events/` gateway. Shared types: `Mood`, `MoodEvent`.
   - **Verify:** tests; the avatar changes (needs Burak's TalkingHead side; until then, a mood label in the interview UI).
   - **Done:** `contracts.md` updated with Burak.
4. **Session log and coverage.**
   - **Action:** `SessionEvent` per turn into `session-log/` (in memory first; the database later); `CoverageEvent` stream.
   - **Verify:** a JSON dump of one interview shows every turn.
   - **Done:** the Feedback Engine (Burak) can consume it.
5. **Verifier.**
   - **Action:** P0 rules on `response.output_audio_transcript.done` (unreleased fact text, diagnosis terms, jargon), plus a silent correction item.
   - **Verify:** tests; live, a forced off-script answer gets flagged in the log.
   - **Next:** a P1 text-model verifier.
6. **Case from the web app.** *Done:* selected cases supply a door note and avatar, and their ID travels with the call offer. `PATIENT_CASE_ID` remains the default. See plan 0005.
   - **Action:** `caseId` in `RealtimeCallOffer`; the library and door-note screens pick it. Depends on Case Engine P1 (summaries, door note).

## Out of scope
- The real gate internals (embedding triggers, question-type classification). They get their own plan, but the tracer's minimal gate must already use the final `decide()` signature.
- The LLM signal classifier and LLM verifier (P1, after rules work).
- Persisting state to the database (after the database decision).
- The Feedback Engine and Live Coach UI.

## Risks and open questions
- **[ASSUMED] Transcript timing:** that the student's transcript arrives within about 300 ms of the `recall` call. Otherwise we fall back to the model's paraphrase. Measure it in task 1.
- **Rules miss implicit empathy;** research shows even LLMs struggle. That's acceptable for the demo, and tunable.
- **Mood `session.update` costs caching.** Keep mood changes rare and measure `response.done.usage`.
- **The case format isn't agreed yet.** Task 1 uses the proposal as a fixture, so changes are local.
- Whether to show trust to the student, or only in the feedback.
