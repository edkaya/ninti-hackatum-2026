---
name: spike
description: Time-boxed feasibility experiment to answer one technical question before building it for real (e.g. Realtime sideband latency, HeadAudio lip sync, gate classification speed). Use when an approach is unproven or an API's behaviour is unknown.
---

# Spike

Adapted from the spike workflow in open-gsd/gsd-core (MIT), trimmed for this repo.

1. **Frame it.** Write down one question, a measurable success criterion, and a timebox (default 45 min). Example: "Can gate + `response.create` stay under X ms after `speech_stopped`?" If you can't state the criterion, ask the user.
2. **Check prior work.** Read `LEARNINGS.md` and `spikes/*/README.md`. Don't redo a settled question.
3. **Build the smallest throwaway** in `spikes/NNN-kebab-slug/`. It must not be imported by `apps/` or `packages/`. Skip error handling and UI unless they are the question.
4. **Measure, don't eyeball.** Log timestamps or counts. API keys are capped: make the fewest live calls you can, and cache responses.
5. **Write `spikes/NNN-kebab-slug/README.md`:** question, verdict (yes / no / partial), numbers, how to rerun, and gotchas.
6. **Hand off the result.** Add non-obvious findings to `LEARNINGS.md` with sources. If the spike settles an architectural choice, propose a row for the Decisions table in `docs/architecture.md`. Don't copy spike code into `apps/` without cleaning it up.

Stop when the timebox runs out. A "no" or "partial" is a valid result. Report it.
