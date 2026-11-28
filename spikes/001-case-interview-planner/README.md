# Spike 001: case interview planner

**Question:** Can a reasoning model turn a case brief (a MedQA row or the "Build a patient" form) into an interview sheet whose reveals survive differently worded student questions, without inventing facts?
**Timebox:** 45 min. **Verdict: yes**, integrated on 2026-11-28 (Case Engine `planning/`, `engine/matching/`, gate `MatchScores`); the live replay through the app code also scores 24/26., if the sheet is paired with embedding matching and "not in case" anchors. Word overlap alone stays brittle even on a good sheet.

## Setup
- `plan.ts`: one Responses API call per case (`gpt-5.5`, reasoning effort medium, strict JSON schema). Input: Avelios as a fact brief; MedQA #1 as its raw `Patient_Actor` section (no exam or test results). Output: facts with a verbatim source quote, category, disclosure tier, stages with unlock rules, `minTrust`, `key`, 12+ student phrasings, and the patient's ideas, concerns and expectations. Cached in `out/*.sheet.json`.
- `eval.ts`: 13 held-out student questions per case (`questions.json`, written before generation), asked in order as one conversation at trust 3. A turn counts when what the patient may say contains an expected word, or when nothing is said for an out-of-case question. Variants:
  - **A** today: hand sheet + gate word overlap (`decide`)
  - **B** planned sheet + the same `decide`
  - **C** planned sheet + embedding match (`text-embedding-3-small`, max cosine over a fact's phrasings, threshold 0.55, top-2 within 0.04)
  - **D** C + anchors: standard history topics (allergies, alcohol, drugs, family, sleep, appetite, past history, work) that the case doesn't cover win over a weaker fact match, so the patient falls back instead of answering with the wrong fact.

## Numbers
| | Avelios | MedQA #1 | Total |
|---|---|---|---|
| A today | 5/13 | 6/13 | 11/26 (42%) |
| B planned + word overlap | 6/13 | 10/13 | 16/26 |
| C planned + embeddings | 11/13 | 11/13 | 22/26 |
| **D** C + anchors | **13/13** | **11/13** | **24/26 (92%)** |

- **Traceability:** 21/21 source quotes found verbatim; 0 diagnosis words in patient text.
- **Richness:** MedQA #1 went from 5 facts to 14. The parser had dropped stairs, wine, occupation and the review-of-systems negatives; the planner kept them, staged arm weakness and recovery after rest, and put alcohol behind trust. Avelios: compound facts split (missed doses and smoking amount became their own trust-gated facts).
- **Cost:** about 40 s and about 4k tokens per case, once, offline. Embedding a whole sheet is one batch call; each turn needs one more embedding (latency not measured here).

## What still fails
- Vague follow-ups without a topic ("Tell me about your eyesight", "Does anything make it better or worse?", both scoring 0.53). They need conversation context: match against the last discussed fact or topic first.
- C without anchors gave wrong facts for questions outside the case (allergies → blood-pressure tablets, alcohol → "Now and then" from smoking). The anchors fixed both; keep them.
- The planner wrote mild invented colour in the patient's view ("it is new for me"). The validator or critic should check the patient's view as well as the facts.

## Rerun
`set -a; . ./.env; set +a; npx jiti spikes/001-case-interview-planner/plan.ts` (skips cached sheets), then `npx jiti spikes/001-case-interview-planner/eval.ts`. `THRESHOLD=0.6` changes the match threshold.

## Gotchas
- `jiti` runs repo TypeScript with `.js` import specifiers; Node's type stripping doesn't.
- Keyword scoring under-counts correct paraphrases ("I don't always remember them" for missed doses); read the per-turn lines, not only the totals.
