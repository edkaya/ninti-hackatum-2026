---
name: debug
description: Scientific-method debugging for a bug or unexpected behaviour. Use when a fix isn't obvious after a first look, especially for realtime voice, WebRTC, gate decisions or avatar sync. Say "diagnose only" to get a root-cause report without a fix.
---

# Debug

Adapted from the debugger agent in open-gsd/gsd-core (MIT), trimmed for this repo.

1. **Pin the symptom.** Expected vs actual, exact error text, and steps to reproduce. Reproduce it before changing anything.
2. **Check `LEARNINGS.md`.** It may already be a known gotcha.
3. **Gather evidence before theorising.** For voice issues, read the per-turn latency log and the realtime event sequence. For gate issues, call `decide()` directly with the same input, since it's pure.
4. **List 2–3 hypotheses**, ranked by likelihood × cost to test.
5. **Test one at a time.** Make one change or one observation per hypothesis and record the result. Revert experiments that didn't confirm it. Don't shotgun changes.
6. **Fix the root cause**, not the symptom. Add a regression test where it's cheap (always for the gate).
7. **Record it.** If it cost more than ~10 min or was non-obvious, add an entry to `LEARNINGS.md` with the source. If a doc was wrong or misled you, fix that doc too.

In diagnose-only mode, stop after step 5 and report: symptom, evidence, confirmed cause, proposed fix.
Don't guess OpenAI Realtime API behaviour. Check the docs and cite them.
