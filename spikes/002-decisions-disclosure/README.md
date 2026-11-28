# Spike 002: Decisions API for disclosure routing

**Question:** Does the OpenAI Decisions API (`POST /v1/decisions`, `gpt-6-luna`, typed `choice` answers with probabilities) pick the right fact more reliably than embeddings, fast enough for the turn loop?
**Verdict: yes, integrated (2026-11-28)** as the default matcher (`GATE_MATCHING=decisions`), with embeddings and word overlap as fallbacks.

## Setup
`eval.ts` runs spike 001's questions plus 11 hard ones (unrelated nearby topics like swallowing and drooping eyelids, vague follow-ups, safe normals, out-of-case topics) on the planned Avelios and MedQA #1 sheets, as one conversation each. Embeddings: `FactMatcher` + `decide`. Decisions: one request per question; input = case facts (developer message, cacheable) + the last 4 turns + the question; one `choice` question over fact ids + `none`; the probabilities become `MatchScores` for the same `decide`.

## Numbers (33 questions)
| | All | Hard (11) | Latency |
|---|---|---|---|
| Embeddings + anchors | 29/33 | 7/11 | about 180 ms |
| Decisions (spike) | 31/33 | 11/11 | p50 276 ms, p90 395 ms, max 460 ms |
| Decisions via app code, probability rule | 32/33 | 11/11 | p50 275 ms, p90 397 ms, max 624 ms |

- Decisions answered swallowing and drooping eyelids with unsure (embeddings returned the nearest negative), resolved "when did that begin?" and "and for how long?" from context, and gave the safe normals.
- Compound questions ("chest pain or shortness of breath?") split the probability between facts, so the gate uses a separate rule for probabilities (≥ 0.25 and within 0.35 of the best).
- Remaining miss: "weakness anywhere else?" → none.
- Cost: input $0.10 per 1M tokens and output not charged (OpenAI's guide); the case prefix is cached per case.

## Rerun
`set -a; . ./.env; set +a; npx jiti spikes/002-decisions-disclosure/eval.ts`
