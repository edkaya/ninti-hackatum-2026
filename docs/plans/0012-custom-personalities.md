# 0012: Custom personalities

**Goal:** A teacher opens **Personalities** in the sidebar, creates "Frank: guarded, dry jokes, anxious" with a few sliders, and then picks it for a case (case creation) or an interview (door note). The patient sounds different, and the facts stay identical.
**Judging criteria:** personality ("two patients with the same disease feel different"), working demo. · **Owner:** Ege (Patient Engine, personality library, web page). Case Engine touch: only the `personalityId` validation in the create-case DTO (Burak). · **Timebox:** ~half a day. · **Status:** done (2026-11-28). Verified by 130 unit, 12 e2e and 6 web tests, lint and build; not yet tried in a browser or a live call. Also added: the home page welcome (Build a patient, Walk in blind) and a personality select in case creation.

## Design
A personality is a set of **traits**. The 7 built-ins keep their handwritten, tested behaviour text and also get trait values, so a new personality can **start from** one. A custom personality is compiled from its traits by plain code into the same `PersonalityProfile` the engine already uses.

| Trait (0–4) | Low ↔ high | Drives |
|---|---|---|
| Anxiety | Calm ↔ panicky | starting mood (`anxious` at ≥3), affect line |
| Talkativeness | Brief ↔ rambling | `speech`: terse / normal / verbose |
| Openness | Downplaying ↔ forthcoming | `surfaceFirst` (≤1), "plays it down" / "guarded" line |
| Trust at start | Wary ↔ open book | `startingTrust` (the gate's trust, so it changes what is revealed) |
| Health literacy | Lay words only ↔ reads up online | how she reacts to jargon; never knows the diagnosis |
| Humour | Serious ↔ dry jokes | tone line |

Plus a **speaking style** from a short fixed list (warm and unhurried, brisk, soft and hesitant…), added to the affect line. The voice itself stays tied to the avatar.

**Safety:** only the compiled trait lines reach the voice model. The teacher's label and description never go into the instructions, so free text can't inject prompts or medical facts.

## Contract changes (`packages/shared`)
- `PersonalityId`: from a 7-value union to `string` (built-in ids unchanged; custom ones are `custom-<uuid>`). A `BuiltInPersonalityId` union stays.
- New `PersonalityTraits`; `PersonalitySummary` gains `builtIn` and `traits`.
- New `CreatePersonalityRequest { label, description?, traits, speakingStyle }`.

## API
- `GET /api/personalities`: built-in, then custom.
- `POST /api/personalities` → `PersonalitySummary`.
- `DELETE /api/personalities/:id`: custom only. A case whose default was deleted falls back to neutral.
- Unknown personality ids are rejected (400) through the personality service, not a fixed `IsIn` list.
- Storage: JSON files in `data/personalities/created/` (gitignored), the same approach as created cases, until the database decision.

## Web
- Sidebar: **Cases** and **Personalities**.
- `/personalities`: built-in and custom cards (traits shown as small bars, **Start from this**, delete for custom ones) beside the editor: name, optional description, "start from", 6 sliders, speaking style, and a live preview (`POST /api/personalities/preview`) of the lines the patient will get.
- Case creation and the door note list every personality in their dropdown.

## Tasks (tracer first)
1. **Tracer:** traits type, `compilePersonality(traits)`, built-in trait values, the repository, POST/GET. An engine spec proves a custom personality changes instructions and starting trust but not the facts.
2. Validation via the service (offer DTO, create-case DTO); DELETE; fallback to neutral.
3. Web page and editor; dropdowns in the door note and case creation.
4. Docs: contracts, patient-engine, frontend, architecture (Decisions row).

## Out of scope
- **Avatar presets page ("People"):** avatars stay matched to a case by age and sex. It's a natural next step.
- The full case builder from the mock (condition-driven fact generation, presentation and difficulty, live case sheet, "hear hello"). That's Case Engine P2.
- Editing a personality after saving (delete and recreate for now).

## Risks
- Trait wording needs tuning by ear. Keep the lines short so the voice model follows them.
- `PersonalityId` becoming `string` loses compile-time checks; runtime validation in the service replaces them.
