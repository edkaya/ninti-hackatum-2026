# Feedback Engine

The Feedback Engine reviews an ended simulated interview. It combines deterministic coverage from the disclosure gate with a model assessment of question precision and diagnosis. Next to it the page shows what the live session tracked in the browser: history areas covered, the behaviour tally and the student's own lines to keep and to improve (see [Patient Engine](patient-engine.md#coverage-and-communication-cues)), and the notes.

## Data flow

1. [RealtimeService](../../apps/api/src/realtime/realtime.service.ts) receives finalized student transcripts in `conversation.item.input_audio_transcription.completed` and patient transcripts in `response.output_audio_transcript.done`. [EngineService](../../apps/api/src/engine/engine.service.ts) stores nonblank transcript lines in event arrival order. It also records the question and result for each `gate.decide()` disclosure and the text and result of each completed manner assessment (router signals, plus `interrupted` when the student talked over the patient), so the precision judgement sees the student's behaviour too. This history is independent of the four-turn routing window.
2. Clicking **End interview** finishes the browser attempt and opens `/feedback`. [RealtimeCall.finish](../../apps/web/src/app/core/realtime/realtime-call.ts) disables the microphone and submits the student's notes while the server session is still available.
3. `POST /api/realtime/calls/:sessionId/finish` takes `{ "notes": "..." }`. The session ID is a UUID. Notes are required as a string, can be empty, and are limited to 20,000 characters. The endpoint snapshots the case and collected evidence, starts closing the call, and evaluates the snapshot in parallel. It returns HTTP 200 after both complete. An unknown or already ended session returns 404. The separate DELETE route ends the call without producing a review.
4. The browser stores the [InterviewFeedback](../../packages/shared/src/interview-feedback.ts) response on the finished attempt. [Feedback](../../apps/web/src/app/features/feedback/feedback.ts) renders the coverage panel, fact details, diagnoses and transcript, followed by the live-session areas, behaviour and moments, and the notes. The page shows a loading state while the request is pending. A failed finish request leaves the self-review and notes available.

The snapshot contains the case as used by the session, the transcript, disclosure decisions, and completed manner assessments. The case sheet and raw gate ledger stay on the server. The finished response exposes the expected diagnosis, a fact-by-fact review, and the transcript. It uses `Cache-Control: no-store`. The app keeps session evidence and the browser review in memory, so refreshing the browser loses the review. There is no saved report or retry endpoint.

## Deterministic coverage

[Fact coverage](../../apps/api/src/feedback/fact-coverage.ts) uses the individual `factId` and one-based `stage` pairs returned by the gate. Each pair earns credit once. If the gate releases stage 3 directly, stages 1 and 2 still count as missing unless they were separately released.

| Field | Rule |
|---|---|
| Scored facts | Every case fact except generated normal answers marked `normal`. Pertinent negatives can count. |
| Fully revealed | Every stage of the fact was released. |
| Partly revealed | At least one stage was released and at least one is missing. |
| Hidden | No stages were released. |
| Reached count | Fully revealed plus partly revealed facts. |
| Weighted coverage | For each fact, multiply its checklist weight by released stages divided by total stages. Sum the result, divide by the sum of all fact weights, multiply by 100, and round to the nearest integer. With zero total weight the score is `null`. |
| Held back | `askedButWithheld` is true if any gate decision withheld the fact, even if a later decision released it. The page shows the note only while the fact remains incomplete. |
| Suggested question | The first authored trigger of a partly revealed or hidden fact, when present. |
| Key finding | The case's `checklist.critical` flag. It labels the fact and does not change the formula. |

For a weight-3 fact with one of two stages released and a weight-1 fact with no stages released, the panel shows **1 of 2 reached** and **38% weighted coverage**. The stacked bar counts facts by status, while the percentage uses checklist weights and stage credit.

A release records what the gate permitted the patient to say. It does not prove the student heard the line or understood it. Transcript events arriving after the finish snapshot and unfinished or interrupted audio can leave gaps.

## Decisions assessment

[FeedbackService](../../apps/api/src/feedback/feedback.service.ts) uses the same OpenAI Decisions SDK pattern as [FactRouter](../../apps/api/src/engine/matching/fact-router.ts). The feedback request runs once per finished interview, outside the live reply path. It uses `AppConfig.gate.decisionsModel` from `GATE_DECISIONS_MODEL`. The client has a 12-second timeout and zero retries.

The developer message defines the rubric. A separate user message carries the expected diagnosis, captured transcript, disclosure decisions, manner assessments, and student notes as evidence. The review sends those fields to the Decisions API. The voice model still receives only the facts allowed during conversation.

| Question | Outcomes and evidence |
|---|---|
| Precision | `precise`, `mixed`, `unfocused`, or `insufficient`. Judge the student's spoken questions for relevance, clarity, and targeted follow-ups. Give credit for a broad opening and for a relevant question even when the gate withheld its answer. |
| Diagnosis | `identified` for the expected diagnosis or an equivalent stated as a conclusion or leading diagnosis. `considered` for a possibility or unranked differential. `incorrect` for commitment to another diagnosis without identifying the expected one. `not-stated` when no diagnosis is stated or the correct one is never considered and the student does not commit to an alternative. Only student speech and notes can earn credit. Patient statements and gate outputs provide context. |

Blank or recognized placeholder diagnoses skip the diagnosis question and return `unavailable`. An interview with no student transcript and blank notes skips the model request entirely. Precision is `insufficient` and a defined diagnosis is `not-stated`. On an API error, timeout, missing answer, or unrecognized choice, the affected assessment stays `unavailable`. Coverage and the transcript still return.

Precision and diagnosis are categorical model judgments. The engine currently gives no per-question grades, evidence quotes, or diagnosis confidence score.

## Written summary
In parallel with the Decisions assessment, `summarize()` asks a fast text model (`OPENAI_SUMMARY_MODEL`, default `gpt-5.4-mini`, Responses API with a strict JSON schema) for `summary { overview, strength, focus }`: 2–3 sentences on how the interview went, one strength (quoting the student where possible) and one concrete thing to change with an example question. Input: expected diagnosis, transcript, fact statuses, behaviour moments and notes; the prompt forbids inventing what was said. On failure `summary` is `null` and the page leaves the box out. Measured: about 3 s for the whole report.

## Where to change the logic

| Change | Start here |
|---|---|
| Which transcript events and gate results enter the review | [RealtimeService](../../apps/api/src/realtime/realtime.service.ts) and [EngineService](../../apps/api/src/engine/engine.service.ts) |
| Coverage denominator, credit for stages, or follow-up selection | [fact-coverage.ts](../../apps/api/src/feedback/fact-coverage.ts) |
| Case-specific weights, key findings, diagnosis, stage wording, and triggers | [CaseSheet](../../packages/shared/src/case-sheet.ts) and the [Case Engine](case-engine.md) |
| Precision rubric, diagnosis rules, model payload, or failure behavior | [feedback.service.ts](../../apps/api/src/feedback/feedback.service.ts) |
| Report fields and presentation | [interview-feedback.ts](../../packages/shared/src/interview-feedback.ts), [feedback.ts](../../apps/web/src/app/features/feedback/feedback.ts), and [feedback.html](../../apps/web/src/app/features/feedback/feedback.html) |

## Verification

Run `npm test` from the repo root. The [Feedback Service tests](../../apps/api/src/feedback/feedback.service.spec.ts) cover the Decisions payload, partial-stage credit, and unavailable model results. The [Patient Engine tests](../../apps/api/src/engine/engine.service.spec.ts) check that review evidence extends past the router window. The [interview flow test](../../apps/web/src/app/features/interview/interview-flow.spec.ts) covers the handoff and coverage display. The model responses in these tests are mocked.
