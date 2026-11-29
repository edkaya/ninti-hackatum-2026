# AGENTS.md

Rules and context for AI coding agents (and humans) in this repo. Keep it short and current. If something here is wrong, fix it in the same change.

## What we're building
A virtual patient that medical students talk to by voice to practise history-taking. The patient has a medical backstory and a distinct personality, reveals facts only when asked the right questions, and is shown as a lip-synced 3D avatar in the browser. After the interview, the student gets feedback.
Built for the Avelios challenge at HackaTUM 2026: [docs/challenge.md](docs/challenge.md).

## Core invariant: do not break this
**The voice model never sees the full case.** The server-side gate (`apps/api/src/gate/`) decides per turn which facts may be said. Only those facts reach the model, as the results of the `recall` tool that the Patient Engine (`apps/api/src/engine/`) handles. The session instructions hold the character, never case facts.
- The gate is a **pure, deterministic function**: no I/O, no side effects. Keep it that way.
- The prompt composer is **plain code, no LLM**.
- The verifier runs **off the critical path**.
- Case sheets stay server-side. Never send a `CaseSheet` to the browser. One deliberate exception: the door note's **Reveal the case** (`GET /api/cases/:id/plan`, a teacher view of the planned facts, never the diagnosis), loaded only on click and never by the interview flow.
- The fact **router** (`engine/matching/fact-router.ts`) sees the whole case including the diagnosis. It runs server-side and returns only choices (fact ids, depth, signals), never text, so the voice model still gets released facts only.

Read [docs/architecture.md](docs/architecture.md) (especially **Decisions**) before changing anything in `realtime/`, `engine/` or `gate/`.

## Stack & commands
NestJS 12 (`apps/api`, ESM, Vitest, oxlint) · Angular 22 (`apps/web`, standalone, Vitest, Spartan UI + Tailwind 4) · shared TS contract types (`packages/shared`, types only, no build) · npm workspaces · Node 26 / npm 12.
Text-LLM calls use the official `openai` SDK (no LangChain/LangGraph). Voice uses the OpenAI Realtime API (WebRTC + sideband via `@openai/agents-realtime`); calls are created server-side, so the browser never holds a token.

| Task | Make | npm |
|---|---|---|
| Install | `make install` | `npm install` (repo root only) |
| Local Postgres (Docker) | `make db` / `make down` | `docker compose up -d` / `docker compose down` |
| Dev API (port 3000) | `make api` | `npm run dev:api` |
| Dev web (port 4200) | `make web` | `npm run dev:web` |
| Test (api + web, single run) | `make test` | `npm test` |
| API e2e | | `npm run test:e2e -w @ninti/api` |
| Lint (api, oxlint) | `make lint` | `npm run lint` |
| Build (api → web) | `make build` | `npm run build` |
| Plan seed interview sheets (OpenAI calls; only missing ones, or name case ids) | | `npm run plan:cases -w @ninti/api [-- <caseId>…]` |

`make help` lists the targets. The Makefile only wraps the npm scripts, so keep the two in sync.

`@ninti/shared` needs no build: it's types only, so edits show up in both apps immediately. Run Angular/Nest CLI commands inside the app with `-w`, e.g. `npm exec -w @ninti/web -- ng generate component features/library/patient-card`.

Env vars: copy `.env.example` to `.env`. All keys are **server only**; the browser never receives a key or token.

## Repo map
```
apps/api/src/      realtime/ engine/ gate/ case-engine/ feedback/ interviews/ database/
apps/web/src/app/  features/ (library, personalities, history, door-note, interview, feedback), core/
packages/shared/   contract types shared by api + web
data/cases/        hand-written case sheets (JSON), seed data loaded into the database
data/evals/        scripted test conversations
docs/              architecture (incl. Decisions), modules/, contracts, evaluation, demo-plan
LEARNINGS.md       gotchas and research findings, with sources
spikes/            throwaway feasibility experiments (never imported by apps)
docs/plans/        feature plans written by the plan skill
.agents/skills/    skills (source of truth; Codex reads here): plan, spike, debug, nestjs, angular
.claude/skills/    one symlink per skill into .agents/skills (Claude Code reads here)
scripts/hooks/     docs-freshness Stop hook, wired in .claude/settings.json and .codex/hooks.json
```

## Ownership
| Area | Owner |
|---|---|
| Voice Pipeline, Patient Engine, Gate Engine, Live Coach | Ege Dogu Kaya |
| Case Engine, 3D Avatar, Feedback Engine | Burak Ayaz |
| Angular app shell, Evaluation + Inspector | TBD |

Stay inside the area you were asked to work on. If a change needs another owner's module, say so instead of rewriting it. Contracts in `packages/shared` change only with both sides agreeing. Update [docs/contracts.md](docs/contracts.md) in the same commit.

## Working rules
- **Latency is a judging criterion.** Don't add work between `speech_stopped` and `response.create` without measuring it. Keep the per-turn latency instrumentation intact.
- **API keys are capped.** Test cheaply: prefer unit tests on the gate, fixtures, and cached responses over live realtime sessions.
- **Never invent medical facts in code or prompts.** Patient facts come only from case sheets: seeded from `data/cases/`, or created later through the teacher tool.
- **Working end to end first, then polish.** UI/UX quality counts: the demo is what judges see.
- **Keep `main` runnable.** Commit small changes.
- Unknown facts or behaviour → write `TBD` and ask. Don't guess OpenAI API behaviour. Check the docs and record findings in LEARNINGS.md.

## Code conventions
Properly layered, modular code that's easy to change, without enterprise extras. The `nestjs` and `angular` skills add framework specifics on top of this section.

**Scope**
- No auth, user accounts, role-based access, Swagger or API versioning. The challenge doesn't need them. Add one only if the team decides to, and record it in Decisions.
- Database: Postgres through TypeORM (Decisions in `docs/architecture.md`). Schema changes go in a new migration in `apps/api/src/database/migrations/`; `synchronize` stays off.
- Backend layering: controller/gateway (transport) → service (logic) → repository (data access). Each table is owned by one module's repository; other modules go through that module's service. Details in the `nestjs` skill.
- Don't build abstractions speculatively. Add a layer or interface when it earns its place, not "for later".
- No coverage targets. Test logic that can be wrong: gate rules, prompt composer, verifier, contract validation.
- No `any`. Prefer small pure functions, and keep side effects at the edges (gateways, OpenAI clients).

**Comments**
- Code explains itself through names and small functions. Comment only the *why* when it isn't obvious (a workaround, an API quirk, a non-obvious rule), with a source link if there is one.
- No comments that restate the code, no JSDoc on self-explanatory functions, no banner or section comments, no commented-out code.

**Modules and files**
- One folder per module (see Repo map). Import a module only through its public surface (its Nest module exports or `index.ts`), never its internal files.
- Types shared across modules or between api and web live only in `packages/shared`.
- File names are kebab-case, with one exported type, DTO or component per file.

**Shared types and DTOs**
- **Shared:** `packages/shared/src/<name>.ts` exports `interface <Name>` (or a type alias), re-exported from `index.ts` with `export type * from './<name>.js'`. **Types only:** no runtime values, decorators, or Nest/Angular imports. The package has no JS output, so a value import fails at runtime. Write fixed value sets as union types (`type Topic = 'pain' | 'medication'`).
- **Backend:** for data the API receives (HTTP body, WebSocket message, loaded JSON), use `apps/api/src/<module>/dto/<name>.dto.ts` with `class <Name>Dto implements <Name>` plus validation decorators. Outgoing data uses the shared interface directly.
- **Both apps:** `import type { <Name> } from '@ninti/shared'`. Never redeclare a shared type.

```ts
// packages/shared/src/patient.ts        (illustrative fields)
export interface Patient { id: string; name: string; }

// apps/api/src/case/dto/patient.dto.ts
export class PatientDto implements Patient {
  @IsString() id!: string;
  @IsString() name!: string;
}

// apps/web/src/app/features/library/patient-card/patient-card.ts
import type { Patient } from '@ninti/shared';
```
`implements` makes the compiler fail if the DTO drifts from the shared type.

## When to write things down
- **New skill:** create it in `.agents/skills/<name>/SKILL.md`, then run `ln -s ../../.agents/skills/<name> .claude/skills/<name>` so Claude Code sees it too.
- **Plan** (`docs/plans/NNNN-slug.md`): before non-trivial work, contract changes or anything on the realtime critical path. Use the `plan` skill (`.agents/skills/plan/`), which covers domain, API and codebase research.
- **Spike** (`spikes/NNN-slug/`): an unproven approach or unknown API behaviour. Time-box it and record a verdict. See the `spike` skill.
- **Decision** (one row in the Decisions table in `docs/architecture.md`): a choice that's expensive to reverse or that someone might "simplify" away. Record the decision, why, and the rejected alternative.
- **LEARNINGS.md**: anything non-obvious that cost more than ~10 minutes (API quirk, config trap, version issue). Include the source. Read it before you debug.

## Keep docs fresh
Docs are part of the change, not a follow-up. Before you finish any task, check this map and update what applies **in the same commit**:

| If you changed… | Update |
|---|---|
| Module behaviour, config, events, open questions | `docs/modules/<module>.md` |
| A type in `packages/shared` | `docs/contracts.md` |
| Data flow, a module, an env var | `docs/architecture.md` (+ `.env.example`) |
| A cross-cutting choice, or rejected an obvious alternative | Decisions table in `docs/architecture.md` |
| Commands, scripts, setup | Commands table above + `README.md` quick start |
| Hit a non-obvious gotcha | `LEARNINGS.md` |
| Finished or changed a planned task | Status in `docs/plans/NNNN-*.md` |

Rules:
- Docs describe what exists **now**. Mark unbuilt things as `Planned` or `TBD`. Never describe them as done.
- When a doc and the code disagree, find out which is wrong, fix it, and say which in your summary.
- Replace stale text. Don't append contradicting notes.
- Keep it short. A doc nobody can skim goes stale.
- A Stop hook (`scripts/hooks/docs-freshness.sh`, for Claude Code and Codex) reminds you when code changed without docs. If nothing applies, say so explicitly in your reply.

## Definition of done
Works in the demo flow, doesn't break existing flows or the latency logging, no secrets in the client or in git, and docs are updated if behaviour, contracts or commands changed.
