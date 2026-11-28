---
name: plan
description: Research and plan a feature, module or change before building it. Covers domain research (medical history-taking, what examiners grade), technical/API research and codebase context, then produces a goal-backward, tracer-first plan in docs/plans/. Use for any non-trivial work, anything that touches a contract or the realtime critical path, or when asked to "plan", "research" or "figure out how to".
---

# Plan

Adapted from the planner, researcher and plan-checker agents in open-gsd/gsd-core (MIT), trimmed for a hackathon.

## 1. Frame the goal
- One sentence, **observable by a user or judge**. Example: "The student asks about medication and the patient admits forgotten BP tablets only on a follow-up question."
- Which judging criterion does it serve (naturalness, medical consistency, personality, working demo; see `docs/challenge.md`)? If none, question whether it's in scope.
- Timebox, and owner (see the ownership table in `AGENTS.md`).

## 2. Load context (always)
`AGENTS.md`, `docs/architecture.md`, the relevant `docs/modules/*.md`, `docs/contracts.md`, the Decisions table in `docs/architecture.md`, `LEARNINGS.md`, `spikes/*/README.md`, existing `docs/plans/`. Don't re-research what's already settled there.

## 3. Pick the research depth
| Level | When | Do |
|---|---|---|
| 0 Skip | Existing patterns only, no new deps or APIs | Go to step 5 |
| 1 Quick | Confirming one known API or library detail | Check docs (2–5 min) |
| 2 Standard | New integration, choosing between 2–3 options, new domain behaviour | Step 4, the lanes you need |
| 3 Deep | Architectural or contract change, novel problem | Step 4, all lanes, and propose a Decisions row |

## 4. Research (only the lanes you need)
**Domain:** what would a medical educator or examiner accept?
- How history-taking is taught and graded (history areas, communication skills, OSCE-style checklists), how real patients talk (lay terms, downplaying, emotion), and what makes a simulated patient unrealistic.
- Output 3–5 rubric ingredients: *Dimension / Good / Bad / Source*, in practitioner language, not AI jargon.
- Output 2–4 domain failure modes (e.g. the patient uses jargon, volunteers everything, or contradicts an earlier answer).

**Technical:** how do the APIs and libraries actually behave?
- Official docs first (2–4 pages max), then GitHub issues for pitfalls. Collect the real API names, events and params you'll use, plus 3–5 pitfalls.
- Note the cost (capped keys) and the latency impact on the `speech_stopped` → first-audio path.

**Codebase:** what already exists?
- Patterns to reuse, contracts in `packages/shared`, and which modules and owners are touched.

**Tag every finding:**
- `[VERIFIED: path:lines or command run]`: you read or ran it this session.
- `[CITED: url]`: from documentation.
- `[ASSUMED]`: from memory, unverified. Never state it as fact. It becomes an open question or a spike.

If an `[ASSUMED]` item could sink the plan, stop and run the `spike` skill first.

## 5. Derive must-haves (goal-backward)
- **Truths:** what must be observably true when this is done (user- or judge-visible, not implementation details).
- **Artifacts:** files and modules that must exist or change.
- **Key links:** wiring between artifacts (e.g. gate decision → prompt composer → `response.create`). Plans fail most often on missing wiring, not missing files.

## 6. Write tasks (tracer-first)
1. **Task 1 is a tracer:** the thinnest path through every layer this touches, end to end, with a real runnable check. Write it to keep, not as a prototype.
2. **Every later task** lets the user do something they couldn't before. "Lay foundation" tasks are a smell.
3. **Each task lists:** files, action, verify (a command or observable check), done.
4. **Mark cross-owner work and contract changes explicitly.** They need the other owner's agreement.

## 7. Check the plan before handing over
- Every truth is covered by at least one task, and every key link is implemented by a task.
- Nothing from the request was silently dropped. Cuts are listed under "Out of scope", with a reason.
- Critical-path latency and API cost impact are stated.
- It fits the timebox. If not, propose a cut, not a rush.

## 8. Output
Write `docs/plans/NNNN-kebab-slug.md`:
```
# NNNN: Title
Goal · Judging criterion · Owner · Timebox · Status: draft
## Research (tagged findings, sources)
## Must-haves (truths / artifacts / key links)
## Tasks (tracer first)
## Out of scope
## Open questions / risks
```
Then:
- Durable domain or API findings → `LEARNINGS.md`, with sources.
- Hard-to-reverse decisions → propose a row for the Decisions table in `docs/architecture.md`.
- Each task's "done" includes the doc updates from the "Keep docs fresh" map in `AGENTS.md`.
- Show the plan summary and wait for the user's go-ahead before implementing.

## 9. After implementing
Set the plan's status to `done` (or note what was cut). Update the module docs, contracts and architecture to match what was **actually built**, not what was planned.
