# 0011: UI redesign (calm clinical design system)

**Goal:** A calm, sharp, space-efficient UI with one token set: library card grid with filters, a two-column door note laid out like a clinical record, a focus-mode interview room without page scroll, and a matching feedback page.
**Judging criterion:** working demo, UI/UX polish. · **Owner:** app shell (TBD), done by Ege. · **Status:** done (2026-11-28). Build, lint and tests pass; not yet checked in a browser (no screenshots taken).

## What changed
- Tokens, fonts, radii and focus rings: `src/tailwind.css`, `src/styles.scss`, Spartan helm components (no card shadows, 2px badges, 2px ring with offset, new `soft` badge variant).
- Shell: 232px sidebar / 56px rail, numbered stepper, 48px top bar with back button; the interview route forces the rail.
- Library, door note (with `microphone-check/`), interview (focus mode, timer, `aria-live` status), feedback.
- Revised after review: one font only (Geist; Geist Mono and Newsreader removed), avatar portraits back on cards, door note and feedback (patient name as card header, then sex and age, then reason for visit), centred pages, a portrait-led door note. The avatar choice stays hidden; the case default avatar drives the 3D stage.
- `PatientSummary` gains optional presentation fields (contract, additive); `RealtimeCall.start` takes an optional microphone id.
- Initial bundle budget warning raised from 500 to 550 kB (501 kB raw, 126 kB transfer after adding Spartan and fonts).

## Out of scope / TODO(data)
- Specialty, difficulty, quote, duration, task and time limit: no case provides them (Case Engine, Burak).
- Interview caption, transcript toggle, "Patient speaking" status: need patient transcript or speaking events in the browser.
- Recent sessions strip: no session history exists.
- Hints and live-transcript toggles on the door note: those settings don't exist outside the interview.
