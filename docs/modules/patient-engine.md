# Patient Engine

**Owner:** Ege Dogu Kaya · **Code:** `apps/api/src/engine/` · **Status:** task 1 of [plan 0004](../plans/0004-patient-engine.md) built: persona compiler, `recall` handler with envelope, session state and ledger, minimal gate, fixture case. Trust and mood steering, the mood stream to the avatar and trust-gated disclosure are built ([plan 0010](../plans/0010-gate-steering.md)). The session log, coverage events and verifier are planned.

The core of Ninti. For each call it holds the session state (case, persona, trust, mood, ledger) and turns the case into the patient: her character goes into the voice model's instructions, and her facts come out through the `recall` tool, one gate decision at a time. Every turn is logged for feedback. It never sends a full case to the voice model or the browser.

## How it fits
```
 Case Engine ── getCaseSheet(caseId) ──┐
                                       ▼
 Realtime (transport) ◄── agent config ── PATIENT ENGINE ── decide(case, state, utterance) ──► Gate (pure)
   │ recall(question) ───────────────────►│  SessionState: trust, mood, ledger, fact stages
   │ student transcripts ────────────────►│  persona compiler · recall handler · verifier
   │ patient transcripts ────────────────►│
   ◄── tool output (JSON) / rare session.update (mood)
                                       │
          MoodEvent ──► events/ ──► Avatar (TalkingHead)     CoverageEvent ──► Live Coach
          SessionEvent ──► session-log/ ──► Feedback Engine
```
- **Realtime** owns the call, turn-taking and the `RealtimeSession`. It asks the engine for the agent configuration (instructions, voice, tools) and forwards transcripts.
- **The engine** owns everything about *who* the patient is and *what* she may say.
- **The Gate** stays pure: `decide(caseSheet, sessionState, utterance) → GateDecision` ([gate-engine](gate-engine.md)).

## Research basis (2026-11-28)
- **Access control plus a self-check** works best against leaking and invented facts: arbitrary disclosure fell from 47.2% to 5.7% (ClinVerse). The patient should get only atomic facts, with a correction loop (MedDialogRubrics). Without explicit fallbacks, a GPT patient invented answers to **56%** of questions its script didn't cover (Holderried 2024). See [case-engine](case-engine.md#what-llm-patient-research-says).
- **Trust:** working virtual patients use simple bounded scores.
  - PatientAct: trust 1–4, steps ±0.25 or ±0.5, start 2.5, a threshold per fact ([arXiv 2608.12750](https://arxiv.org/html/2608.12750)).
  - Adaptive VP: no decay, and **open, exploratory questions mattered more than empathy** ([arXiv 2606.10051](https://arxiv.org/html/2606.10051)).
  - State-Aware VP: hidden facts unlock once "trust reaches the required threshold" ([arXiv 2611.02067](https://arxiv.org/html/2611.02067)).
- **What students do that matters:**
  - Patients signal emotion through cues rather than stating it (Suchman 1997).
  - Being cut off early hides concerns: clinicians redirected after a mean of 23.1 s (Marvel 1999).
  - Feeling judged suppresses disclosure (Lucas/Gratch 2014).
  - Students respond empathically to only about 34% of cues ([PMC5133146](https://pmc.ncbi.nlm.nih.gov/articles/PMC5133146)).
  - Zero-shot LLM empathy detection is unreliable on implicit distress ([arXiv 2601.09696](https://arxiv.org/abs/2601.09696)).
- **Realtime model behaviour** (OpenAI docs):
  - It follows instructions literally, so avoid stacked "must/never" rules.
  - In long sessions, say explicitly what is **current state** and what is **background**.
  - Tool results should be a **JSON envelope**, not "repeat exactly".
  - Changing instructions mid-session **costs prompt caching**.
  - **No temperature** in the GA API.
  - Voice is fixed after the first audio.
  - A 12-minute session uses about 10k audio tokens, well inside the 128k context window (about $0.25–0.40 per session on the mini model; our estimate).
  - Sources: [realtime-models-prompting](https://developers.openai.com/api/docs/guides/realtime-models-prompting), [realtime-costs](https://developers.openai.com/api/docs/guides/realtime-costs), [client-events](https://developers.openai.com/api/reference/resources/realtime/client-events), [realtime-api blog](https://developers.openai.com/blog/realtime-api).
- **SDK output guardrails don't fit a patient:**
  - When one trips, the SDK cancels the reply and injects a **user** message telling the model to apologise ("Your last answer was blocked…").
  - That breaks character and pollutes the conversation history.
  - On WebRTC it also doesn't send `output_audio_buffer.clear`.
  - Source: `@openai/agents-realtime` 0.22.0 `guardrail.ts`, `openaiRealtimeBase.ts`.
- **Avatar:** TalkingHead's `setMood()` accepts only `neutral, happy, angry, sad, fear, disgust, love, sleep` and **throws** on anything else. Its mood speech-rate and pitch deltas only affect its own TTS, not our realtime audio, so vocal emotion has to come from the model's instructions ([talkinghead.mjs](https://raw.githubusercontent.com/met4citizen/TalkingHead/main/modules/talkinghead.mjs)).

The Case Engine resolves the selected case ID before the session starts. Calls without a case ID use the configured case and persona.

## Responsibilities
1. **Start a session** for a `caseId`: load the `CaseSheet` (Case Engine), create `SessionState` from the persona's baseline, pick the voice, and compile the instructions.
2. **Persona compiler:** case + chosen personality → fact-free session instructions in the prompting guide's labelled sections (Role, Personality & Tone, Verbosity, Staying in Character, Preambles, Staying Quiet, Current Mood). This is today's `test-persona.ts`, generated from the case instead of hand-written.
3. **Track student turns:** for every completed student transcript, derive behaviour signals and update trust and mood. This happens on every turn, not only medical ones, because empathy during small talk counts too.
4. **Handle `recall`:**
   - pick the utterance;
   - call the gate;
   - apply the decision to the state;
   - return the JSON envelope;
   - log the turn.
5. **Keep the ledger:** which fact ids (and which stage) have been revealed and when. Improvised harmless details stay consistent through the conversation history itself; the ledger is the authority for **facts**.
6. **Mood:** derive it from persona baseline, trust and events. Push a `MoodEvent` to the avatar on change. Update the voice delivery through `recall` output, and through `session.update` only on a real mood change (rare, because each update costs caching).
7. **Verifier (off the critical path):** check each patient utterance against the ledger and case. Log flags, and correct silently if needed.
8. **Emit:** `CoverageEvent` → Live Coach, and `SessionEvent`s → session log → Feedback Engine.
9. **End the session:** finalise the log and hand off to the Feedback Engine.

## State
```ts
interface SessionState {
  sessionId: string; caseId: string; caseVersion: number;
  personalityId: PersonalityId; avatar: AvatarName; disclosure: { surfaceFirst: boolean };
  turn: number;
  trust: 0 | 1 | 2 | 3 | 4;              // start from persona: distrustful 1, reserved 2, others 2–3
  mood: Mood;
  factStages: Record<string, number>;    // factId → highest stage revealed (0 = not yet)
  revealed: { factId: string; stage: number; turn: number }[];  // the ledger
  topicsAsked: string[];                 // categories the student asked about, incl. pertinent negatives
  flags: VerifierFlag[];
}
type Mood = 'neutral' | 'anxious' | 'sad' | 'irritated' | 'relieved';
```

### Trust: the simplest defensible model (research-based, tunable)
- An integer from 0 to 4. The **start** comes from the persona.
- **Per turn, change by at most ±1** (built as `gate.assess` + `state/apply-assessment.ts`):
  - +1 for empathy or summarising back;
  - −1 for a judgemental remark (wins over empathy in the same turn);
  - 0 otherwise. Interrupting and brushing off a cue are planned (they need timing and context).
- **No decay**, and a revealed fact stays revealed.
- Facts carry `minTrust` (Case Engine, 0–1, scaled ×4 here). The surface stage is always given; deeper stages wait for trust, and the envelope says `holding_back`.
- **Signals come from the student's transcript.** P0 (built) uses rules: open-question starters, empathy and summary phrases, judgemental phrasing, a jargon lexicon. P1 adds a small text-model classifier off the critical path; its result applies to the **next** turn, so it never adds latency.

### Mood (maps 1:1 to the voice and to TalkingHead)
| Mood | Typical trigger | Voice delivery note (in instructions) | TalkingHead |
|---|---|---|---|
| `neutral` | baseline for calm personas | even, matter-of-fact | `neutral` |
| `anxious` | anxious persona; worrying topic; jargon | a little fast, hesitant | `fear` |
| `sad` | discussing impact on life, loss | slower, quieter, trailing off | `sad` |
| `irritated` | trust ≤ 1 after a judgemental or rushed question | clipped, short answers | `angry` |
| `relieved` | empathy or a clear explanation after worry | warmer, relaxed | `happy` |

"Reserved" and "distrustful" aren't moods. They show as **low trust** (saying less), not as a facial expression. Change mood at most once per turn, and only on a turn boundary. Built rules: judgemental → `irritated`; jargon → `anxious` (unless irritated); empathy while anxious, sad or irritated → `relieved`. On a change, `studentSaid` returns the recompiled instructions, realtime re-sends them with `session.updateAgent`, and a `MoodEvent` goes to the browser over SSE.

## The recall turn (critical path)
1. **Pick the utterance.** Use the student's own words: the latest committed transcript. If it hasn't arrived yet, wait at most about 300 ms, then fall back to the tool argument, which is the model's paraphrase. Transcription is asynchronous; see [LEARNINGS](../../LEARNINGS.md).
2. **Call the gate:** `decide(caseSheet, state, { text, signals })` → `GateDecision { facts: [{ factId, stage, lay }], fallback?, worry?, reasons }`.
3. **Apply it:** update `factStages`, the ledger, `topicsAsked` and mood. This is pure: `applyDecision(state, decision)`.
4. **Compose the JSON envelope.** This is plain code with no LLM call, following the guide's "current state" pattern:
   ```json
   { "you_can_say": ["Well… about a pack a day, if I'm honest."],
     "if_nothing_fits": null,
     "already_told_the_doctor": ["just a bit tired lately", "smokes now and then"],
     "delivery": "a little embarrassed, hesitant",
     "length": "one or two short sentences" }
   ```
   If nothing may be revealed: `you_can_say: []`, `if_nothing_fits` carries the case fallback's **meaning** ("You are not sure and haven't noticed anything like that"), and `length` is "a few words". She phrases it herself, differently each time. A fixed line was read out verbatim on every fallback.
5. **Log** a `SessionEvent` (`recall`) with latency.

Budget: steps 1–4 are pure code plus at most one embeddings call inside the gate. Target under 100 ms on top of the transcript wait. The P0 latency log already measures first audio; add `recall` duration to it.

## Verifier (off the critical path)
- **Input:** each `response.output_audio_transcript.done`, which is the patient's spoken text, and also arrives for interrupted replies.
- **P0 (rules):**
  - lay text from a fact **not** in the ledger, i.e. she said something the gate didn't release;
  - a diagnosis term;
  - jargon from the lexicon.
- **P1 (LLM):** a small text model with structured output answers: "Does this utterance state a medical fact not in [ledger + fallbacks]? Does it contradict [ledger]?"
- **On a flag:**
  1. Log `SessionEvent` `verifier_flag`. This is also the consistency evidence for evaluation and the demo.
  2. For a contradiction or an invented fact, append a **system** conversation item (`conversation.item.create`): "Note: you have not noticed X. Don't mention it again unless asked."
  3. Never make the patient apologise.
- **Not** the SDK's `outputGuardrails`, because of its apology message and fake user turn (see Research).

## Events (proposals; agree in `docs/contracts.md` before building)
| Event | To | Shape (draft) |
|---|---|---|
| `MoodEvent` | Avatar via SSE `GET /api/realtime/calls/:sessionId/events` | **Built:** `{ type: 'mood', mood: Mood }`; the web maps it to TalkingHead (`AvatarViewer.setMood`) |
| `CoverageEvent` | Live Coach | `{ sessionId, factId, category, stage, at }` and `{ sessionId, category, untouched: true }` |
| `SessionEvent` | session log → Feedback | `{ sessionId, turn, at, type: 'student_turn' \| 'patient_turn' \| 'recall' \| 'trust_change' \| 'mood_change' \| 'verifier_flag' \| 'interrupted', data }` |

## Module layout
```
apps/api/src/engine/
  engine.module.ts · engine.service.ts (+ spec)   built: session registry, start/studentSaid/end, recall handling
  state/        session-state.ts, apply-decision.ts (+ spec)            built: pure
                apply-assessment.ts                                     built: trust ±1 within 0–4, mood (plan 0010)
  persona/      persona-compiler.ts (+ spec)                            built: case + personality → fact-free instructions, greeting
  personality/  personalities.ts (+ spec)                               built: 7 behaviour profiles (plan 0009)
  encounter/    resolve-encounter.ts (+ spec)                           built: defaults, unknown personality, avatar fit → 400
  recall/       patient-tools.ts, pick-utterance.ts, recall-envelope.ts (+ specs)   built
  verifier/     verifier.ts                                             planned (task 5)
```
Realtime keeps transport only (`clients/`, `sdp/`, `turns/`) and calls `EngineService` for the agent config and transcripts.

## Routing: one router call per student turn (default)
`matching/fact-router.ts` sends one Decisions API request for every student transcript (`studentSaid`), about 0.5–1 s before the model calls `recall` (`GATE_DECISIONS_MODEL`, default `gpt-6-luna`). Input (`routing-context.ts`): the whole case as a cacheable developer message (facts in steps, flags, the patient's own view, the diagnosis), which facts were already told, the last 4 turns, the student's words. Questions:
- **answer** (choice): a fact id, `own_view`, `normal` (an everyday topic not in the case where a normal answer can't mislead), or `none`;
- **depth** (choice): `next` (one step) or `all` (a specific, well-aimed question);
- **manner**, in a second, parallel call with only the student's sentence and the patient's last line (inside the routing call, jargon and judgement scored low even for clear cases): empathy, judgemental, jargon, stacked questions, open question. Thresholds: 0.4 for the watch behaviours, 0.5 otherwise; each turn's scores are logged (`Manner …`). They move trust and mood (`gate.assessSignals`); a mood change reaches the realtime layer through `onMoodChange`.

On `recall`, the early result is used if it found something; otherwise (a mis-transcription like "I bring you in today") it routes again with the model's reading of the question. The probabilities become `MatchScores` for the pure gate, which still enforces trust gates, surface-first personalities and the ledger. If the router fails or takes over 1.2 s: word overlap in the gate and the rule-based signals. Live (spike 002): 32/33 on held-out and hard questions; live calls showed correct follow-ups, normals and judgement detection. `engine/matching/fact-matcher.ts` (embeddings) is no longer in the turn loop.

## Coverage and communication cues
`coverage/coverage.ts` maps revealed facts' categories to 8 history areas (complaint, symptoms, other, history, medication, lifestyle, family, worries); `own_view` counts as worries. Coverage comes from the router's judgement of every student turn (the areas of the facts it picked, or worries for the patient's own view), because the voice model may answer everyday questions (work, hobbies) without calling `recall`; without a router it falls back to the facts `recall` revealed. 1 = asked, 2+ = followed up; it never says what is left. Each judged turn adds its signals to a tally and, if it showed empathy, jargon, judgement, stacked questions (router predicates) or an interruption, emits a `CueEvent` with all its signals and the student's words. Interruption is measured, not judged: the realtime layer reports `input_audio_buffer.speech_started` while the patient's audio plays (`studentInterrupted`), and it counts only if a sentence of 3+ words follows (coughs and "mhm" don't). Live calibration on clear phrasings: judgemental 0.98, jargon 0.87–0.95, stacked 1.00, empathy 1.00; a transcript that drops a word ("how can you know" for "how can't you know") scores 0.17, so misses usually come from transcription. Open questions are only tallied (for the review): nearly every question is one, so a live cue for them was noise. The judgement predicate lists doubting the patient ("how can you not know…?") explicitly; it was missed before. The realtime layer streams both through `onCallEvent`; the interview panel shows them, and the attempt carries them to the review.

## Personalities
Seven built-ins (handwritten behaviour, `personality/personalities.ts`) plus teacher-made ones ([plan 0012](../plans/0012-custom-personalities.md)). Every personality has six traits (0–4: anxiety, talkativeness, openness, trust at start, health literacy, humour) and a speaking style. A custom one is compiled from them by plain code (`personality/compile-personality.ts`) into the same profile: behaviour lines, affect, speech length, recall, starting trust and mood, `surfaceFirst` (openness ≤ 1). Its label and description never reach the voice model. `PersonalitiesService` lists, creates, previews and deletes; `PersonalityRepository` keeps custom ones in the Postgres `personalities` table, cached in memory (in memory only without `DATABASE_URL`). A chosen unknown personality → 400; a case default that was deleted falls back to Neutral.

## Encounters
Each call plays one **encounter**: case × personality × avatar ([plan 0009](../plans/0009-case-personality-avatar.md)). `start(sessionId, { caseId, personalityId, avatar })` fills in the case defaults and rejects unknown personalities or avatars that don't fit the case's sex and age. The personality sets behaviour lines, starting trust and mood, and `surfaceFirst` (downplaying, reserved, distrustful: staged facts come one stage at a time even when asked specifically). The facts never depend on it; `engine.service.spec.ts` checks that three personalities reveal identical answers.

## Integration contracts
- **Browser:** `GET /api/patient` (`engine/patient.controller.ts`) returns a `PatientSummary`: configured case and persona IDs, door note, and avatar. The Case Engine serves selectable-case summaries. Never facts; an e2e test checks it.
- **Case Engine:**
  - `getCaseSheet(caseId)`: server only.
  - Uses `persona`, `facts` (ids, `lay` stages, `disclosure`, `minTrust`), `fallbacks` and `communication.mustAskPatientQuestions`. The engine may have her ask "Is it my heart?" when `worry` is set.
- **Gate:** receives `SessionState` read-only and returns a `GateDecision`. The engine is the only writer of state.
- **Realtime:** `RealtimeCallOffer` gains `caseId` (a contract change; the web app sends the selected case from the library / door-note screens).
- **Feedback:** reads the `SessionEvent` log plus the case's derived checklist. Coverage = `revealed` fact ids + `topicsAsked`.

## Open questions
- Trust deltas need tuning by ear. Should a trust indicator be shown to the student (gamey?) or only in the feedback?
- Where `worry` comes from: a gate edge case ("Is it my heart?") or a persona trait.
- Whether the P1 verifier's correction message should be visible in the Inspector view.
- Persisting `SessionState` (in memory per call for now; the session log is the durable record).
