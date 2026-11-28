# Gate Engine

**Owner:** Ege Dogu Kaya · **Code:** `apps/api/src/gate/` · **Status:** tracer gate built (`decision/decide.ts`): matches by word overlap with each fact's trigger questions, matches against both the student's transcript and the voice model's reading of the question (the `recall` argument), advances staged facts one stage per question, or jumps straight to a later stage when the question names its content (ASPE tier D, "withheld unless specifically asked"), at most 2 facts per turn, case fallback otherwise. Since [plan 0010](../plans/0010-gate-steering.md): `assess/` reads every student transcript (rules for empathy, summary, judgement, jargon, open questions) and returns the trust step and mood, and `decide` holds deeper stages of sensitive facts back until trust ≥ `minTrust` × 4. Since spikes 001–002, the router model judges and `decide` enforces: with `MatchScores` it answers `own_view` and `normal` choices with a meaning for the voice model, reveals one step or (with `depth: 'all'`, unless the personality is surface-first) everything, always within trust gates; `assessSignals` turns the router's manner signals into trust and mood (the regex `assess` is the fallback). Facts match Decisions API probabilities (≥ 0.25 and within 0.35 of the best, so both halves of a compound question pass) or embedding similarity (≥ 0.55 and within 0.04); nothing when "none" or an uncovered history topic scores at least as high as the best fact, and by word overlap otherwise (only matches within 0.15 of the best). It stays pure: the embeddings are computed in `engine/matching/`. Question types and conversation context for vague follow-ups ("does anything make it better?") are planned.

The disclosure gate is a **pure function** with no audio and no side effects:

```ts
assess(sessionState, studentUtterance) → TurnAssessment   // every student turn: signals, trustDelta (±1), mood
decide(caseSheet, sessionState, studentUtterance) → GateDecision   // every recall: which fact stages may be said
```

The gate enforces selective disclosure and consistency by construction rather than by prompt instruction.

## Per turn
1. **Classify** the utterance:
   - question type: open / specific / follow-up / closed yes-no
   - topics, mapped to history areas
   - signals: empathy, jargon, interruption, summarising
   - multiple questions in one utterance
2. **Find candidate facts:**
   - facts whose triggers match, by embedding similarity against precomputed example questions
   - for open questions, open-level facts in the current topic
   - for follow-ups, the next stage of the last revealed fact
3. **Apply rules** (deterministic code):
   - a fact is allowed only if its reveal level matches the question type **and** trust ≥ its threshold
   - staged facts advance one stage at a time
   - at most 1–2 new facts per turn
4. **Handle edge cases:**
   - question about something not in the case → pertinent negative or "not that I've noticed"
   - "Is it my heart?" → worry, nothing new revealed
   - jargon → confusion ("dysp-what?")
5. **Return** a `GateDecision` with reasons. Draft shape (from the [Patient Engine](patient-engine.md#the-recall-turn-critical-path) design): `{ facts: [{ factId, stage, lay }], fallback, withheld, reasons }` (built; `worry` planned). The gate reads `SessionState` (trust, fact stages) but never writes it; the Patient Engine applies the decision. Input facts follow the proposed `CaseSheet` ([case-engine](case-engine.md)).

## Testing
Being pure, the gate is the easiest module to test. Write unit tests per rule and per edge case. Scripted conversations live in `data/evals/`.

## Open questions
- Acknowledgement detection ("ok", "mhm") currently lives in `apps/api/src/realtime/turns/backchannel.ts` as a stopgap. Fold it into **Classify** when the gate is built.
- Classifier: rules today (`assess/signals.ts`, no latency). A text-model classifier for implicit empathy would run off the critical path and apply to the next turn.
- Embedding model: TBD (`OPENAI_EMBEDDING_MODEL`)
