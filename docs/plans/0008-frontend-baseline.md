# 0008: Frontend baseline

**Goal** — A student picks a case, reads the door note, interviews the lip-synced patient while taking notes, and finishes with a review they can use for another attempt. This gives judges a complete path through the live demo.

**Owner** — Angular app shell, TBD. **Status** — Frontend baseline integrated with the Case Engine catalog and editor. Automated assessment remains follow-up work.

## Layout and visual direction

Use a light header with a chevron toggle and breadcrumb above the content. The persistent left sidebar carries the Ninti logo, Cases link, and session progress when an interview is underway. On narrow screens it opens as a drawer. The interview has a separate right-hand workspace for notes and help.

Superseded on 2026-11-28: PrimeNG was replaced by Spartan + Tailwind (see Decisions in `docs/architecture.md`); the palette below carried over. Originally: use PrimeNG styled mode with an Aura preset customized in the spirit of its Noir example. Start with a cool off-white canvas (`#f7f8fa`), white panels, fine grey borders (`#dfe3ea`), charcoal text (`#171b23`) and an ink-blue avatar stage (`#171d28`). Use compact headings, restrained rounding, and status colors for connection and errors. Use static portraits for case thumbnails and load the live 3D viewer in the interview room. [PrimeNG styled mode](https://primeng.dev/theming#noir)

| View | Composition and primary action |
|---|---|
| **Library** `/cases` | Cases use a compact list with a portrait, the public presenting reason and an **Open case** action. The catalog includes the case creation dialog and deletion in each case’s settings. |
| **Door note** `/consultation/:caseId` | One narrow sheet with the patient's name, age and presenting reason. Include the assigned avatar and a short headset or microphone note. **Enter interview** opens the room. The room shows an explicit microphone start action so the existing audio initialization runs from a user gesture. |
| **Interview** `/interview/:caseId` | Give the patient roughly two-thirds of the width. Put the mic state and **End interview** in a control bar below the stage. The right rail opens to **Notes**, with an optional **Interview help** tab. On tablet, use a dismissible drawer to keep the stage visible. Preserve notes across navigation to feedback. |
| **Feedback** `/feedback` | Shows **Topics you marked**, **Questions to try next time**, and the student's notes. Automated assessment is pending the Feedback Engine. End with **Try again** and **Back to library**. |

## Research and boundaries

- [VERIFIED: `apps/web/src/app/app.routes.ts`, `core/patient/current-patient.ts`, `docs/contracts.md`] The root route redirects to the catalog. A case ID selects a public door note and travels through the call offer to the Patient Engine. The default consultation still uses `GET /api/patient`.
- [VERIFIED: `apps/web/src/app/core/avatar/avatar-presets.ts`, `core/realtime/realtime-call.ts`, `docs/modules/realtime-avatar.md`] The case assigns one of the seven bundled avatar presets. The room uses it for the live model and for the existing voice mapping.
- [VERIFIED: `docs/modules/patient-engine.md`, `docs/contracts.md`] Coverage and feedback events are proposed. For the baseline, let students mark broad topics themselves and reveal general question prompts on demand, such as “Ask how this affects daily life.” Keep hints free of hidden case details. Use only states the browser can verify, such as connecting, mic active and connection error. Captions and turn states depend on a browser-safe event feed.
- [VERIFIED: `apps/web/package.json`, `apps/web/src/app/ninti-preset.ts`] PrimeNG 22.1 is installed and uses a custom Aura preset. PrimeUI reports a notice when a license key is absent. A deployment configuration for the team license is pending. [Release notes](https://blog.primeui.dev/blog/primeng-22-1-0/) · [License setup](https://blog.primeui.dev/blog/setting-up-a-primeui-license-key/)
- The active attempt, notes, and topic marks live in a signal service. Keep the existing realtime service and avatar integration as the call path. The UI adds zero work to the speech-to-response path and requires no additional model calls.

## Implementation order

1. **Demo flow built.** The PrimeNG shell and lazy-loaded routes follow the selected case through the door note, room and feedback. The browser releases call resources on exit. A live smoke call is pending.
2. **Review built.** Notes, student-marked topics and general hints live in one attempt. Feedback shows the same notes and marks. Retry opens the same case’s door note and starts a fresh attempt.

**Deferred** — Automated coaching and assessment, transcripts, and new 3D models. These depend on the relevant module owners or contracts.
