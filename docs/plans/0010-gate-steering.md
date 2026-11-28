# 0010: Gate steering (trust, mood, trust-gated disclosure)

**Goal:** During the interview the gate steers the patient. Every student turn can move her trust and mood. A judgemental remark makes her clipped and holds back sensitive details; empathy relaxes her and opens them up. Her voice and the avatar's face follow her mood.
**Judging criteria:** personality, medical consistency, naturalness. · **Owner:** Ege (gate, engine, realtime). The avatar `setMood` hook is in Burak's `core/avatar/` and needs his review. · **Status:** done (2026-11-28). Verified by 123 unit, 11 e2e and 6 web tests, lint and build. Not yet checked by ear in a live call.

Refines tasks 2 and 3 of [plan 0004](0004-patient-engine.md).

## Design: the gate decides, the Patient Engine applies
```
every student transcript ─► gate.assess(state, utterance) → { signals, trustDelta, mood }
                             └► engine: applyAssessment (trust ±1 within 0–4, mood)
                                 └► mood changed? → session instructions re-sent (voice tone)
                                                   → MoodEvent over SSE → avatar setMood
recall (medical questions) ─► gate.decide(case, state, utterance)
                              honours trust ≥ fact.minTrust (0–1 × 4) for stages beyond the first
```
- Both gate functions stay pure. `assess` runs in `studentSaid`, before a waiting `recall` reads the state, so a turn's judgement already applies to its own answer.
- **Signals (rules):** empathy, summary, judgemental, jargon, open question (`gate/assess/signals.ts`).
- **Trust:** +1 for empathy or a summary, −1 for judgement (judgement wins), 0 otherwise. No decay.
- **Mood:** judgemental → `irritated`; jargon → `anxious` (unless irritated); empathy while anxious, sad or irritated → `relieved`; otherwise unchanged.
- **Disclosure:** a sensitive fact (`minTrust`) gives its surface stage freely and holds deeper stages back until trust is high enough. A single-stage sensitive fact is held back entirely. The envelope then carries `holding_back` (or a guarded `if_nothing_fits` meaning).
- **Voice:** on a mood change, `session.updateAgent` re-sends the recompiled instructions (Current Mood). This resets the prompt cache, but mood changes are rare. Each `recall` envelope also carries the `delivery` note.
- **Avatar:** `GET /api/realtime/calls/:sessionId/events` (SSE) sends the current mood on connect and every change. Trust is never sent.

## Contract changes (`packages/shared`)
- New: `StudentSignal`, `TurnAssessment`, `MoodEvent { type: 'mood'; mood }`.
- `GateDecision` gains `withheld: string[]`.

## Tasks
1. **Tracer:** `gate.assess` on every transcript, `applyAssessment`, engine log. Done.
2. **Trust-gated `decide`** with `withheld`, guarded meaning and `holding_back` in the envelope. Done.
3. **Mood to voice:** `studentSaid` returns a `MoodChange`; realtime re-sends the instructions. Done.
4. **Mood to avatar:** SSE stream, `RealtimeCall.mood`, `RealtimeAvatar [mood]`, `AvatarViewer.setMood` (TalkingHead mapping). Done.

## Out of scope
- **Question type in `decide`** (open vs specific vs follow-up): the existing stage jump already treats specific questions; open questions are detected as a signal for feedback only.
- **Interruption and "brushing off a cue" signals:** they need realtime timing and conversation context.
- **A text-model classifier** for implicit empathy (P1, off the critical path).
- **Trust-gated facts in the MedQA cases:** only the Avelios smoking fact has `minTrust`. Adding it to showcase cases is Burak's data.
- **Showing trust:** feedback only, later (plan 0004, task 4).

## Risks
- The rules miss implicit empathy and can misfire on phrasing. Tune by ear and record cases in `data/evals/`.
- `updateAgent` mid-reply applies to the next response. Measure cache cost from `response.done.usage` if moods change often.
