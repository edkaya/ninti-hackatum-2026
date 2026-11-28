# Gate Engine

**Owner:** Ege Dogu Kaya · **Code:** `apps/api/src/gate/`

The disclosure gate is a **pure function** with no audio and no side effects:

```ts
decide(caseSheet, sessionState, studentUtterance) → GateDecision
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
5. **Return** a `GateDecision` with reasons. Full shape: TBD (brief truncated here; see [contracts](../contracts.md)).

## Testing
Being pure, the gate is the easiest module to test. Write unit tests per rule and per edge case. Scripted conversations live in `data/evals/`.

## Open questions
- Acknowledgement detection ("ok", "mhm") currently lives in `apps/api/src/realtime/turns/backchannel.ts` as a stopgap. Fold it into **Classify** when the gate is built.
- Classifier: an LLM call, embeddings, or rules? Latency budget: TBD
- Embedding model: TBD (`OPENAI_EMBEDDING_MODEL`)
