---
name: angular
description: How to write Angular frontend code in this repo (apps/web). Use when creating or changing a component, service, route or frontend test, or any file under apps/web.
---

# Angular in Ninti

Modular Angular with a good UI/UX. Read `AGENTS.md` → Code conventions first. This skill only adds the Angular specifics.
Reference files `references/components.md` and `references/rxjs.md` are from Jeffallan/claude-skills (MIT, see `LICENSE`).

## Layout
```
apps/web/src/app/
  features/<feature>/   library, builder, door-note, interview, feedback: one lazy-loaded route each
  core/                 app-wide services: realtime (WebRTC), avatar, events (WebSocket)
```
- A feature never imports from another feature. Shared UI moves to `core/` or a `shared/` folder once a second feature needs it.
- WebRTC, audio, TalkingHead and the WebSocket connection live in `core/` services, never in components.

## Components
- Angular 22 uses the 2025 file naming: `patient-card.ts` (class `PatientCard`), not `.component.ts`. Generate with `npm exec -w @ninti/web -- ng generate component <path>`.
- Standalone, `ChangeDetectionStrategy.OnPush`, and `inject()` for dependencies.
- Signal inputs and outputs (`input()`, `input.required()`, `output()`), with `signal()` and `computed()` for local state.
- New control flow (`@if`, `@for` with `track`).
- Smart (feature page) components talk to services. Presentational components only take inputs and emit outputs.
- Details: `references/components.md`.

## State and data
- State lives in services as signals. No NgRx or other store library.
- Use RxJS for streams (WebSocket events, timers), and convert to signals with `toSignal()` at the component edge.
- Clean up subscriptions with `takeUntilDestroyed()` or the `async` pipe.
- Details: `references/rxjs.md`.
- Types come from `@ninti/shared` via `import type`. Never redeclare them.

## UI/UX
The demo is what judges see, so the interview screen should feel calm and clinical, like entering a consultation room.
- **Make every state visible:** connecting, listening, patient speaking, thinking, error, and a reconnect or text fallback. The student should never wonder whether the mic is on.
- **Keep the avatar and the conversation the focus.** Coach hints and captions are secondary and dismissible.
- **Accessible:** keyboard-usable, visible focus, sufficient contrast, labelled controls, captions for the patient's voice.
- **Responsive** down to laptop and tablet widths. Phones are not a target.
- **Motion:** subtle transitions only, and respect `prefers-reduced-motion`.
- Component library and styling approach: TBD (see Open decisions). Until then, keep styles in component SCSS with shared CSS variables for colours and spacing.

## Tests
- Test services with real logic, and components only where behaviour is non-trivial (e.g. interview turn state). No coverage targets.
- Never hit the live OpenAI API from tests or dev mocks. Use recorded fixtures.

## Don't add
NgRx, auth or role guards, or i18n (English only).
