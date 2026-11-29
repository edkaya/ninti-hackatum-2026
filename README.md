# Ninti: talk by voice, earn their trust, get real feedback

Ninti is a virtual patient that medical students interview by voice to practise **history-taking**. Built for the **Avelios challenge at HackaTUM 2026**.

**Live:** https://ninti-production.up.railway.app

## Why
History-taking is learned by talking to patients, but practising with actors is rare and expensive. Most AI patients fail at the hard part: they tell you everything as soon as you ask anything. Ninti's patients behave like real ones. They only answer what you ask, hold back until they trust you, and react to how you speak to them.

## What it does
- **Pick a patient** from a library of 7 cases built from real case data (AgentClinic MedQA), each with their own lip-synced 3D avatar, or **build your own**.
- **Choose a personality** (anxious, downplaying, irritable, distrustful…) or create one with trait sliders. Same case, different patient, identical medical facts.
- **Interview by voice.** The patient answers naturally but only reveals what your questions earn. Empathy builds trust; judgement, jargon and interrupting lower it. Mood and trust show live over the avatar, and the face follows the mood.
- **A live coach** tracks which history areas you've covered and flags your communication moments in your own words.
- **Feedback afterwards:**
  - facts reached and missed, with questions to try;
  - question precision and whether you found the diagnosis;
  - a written summary and the full transcript.
- **Progress over time:** every interview is saved. Home shows your last interview, score trend, diagnosis hit rate and blind spots across interviews. Transcripts export to Excel.

## How it works
```
Plan the case (once)          The interview (every turn)                              Feedback
case source                   student's voice → OpenAI Realtime (voice model)         Feedback Engine
  → reasoning planner           → recall tool → Patient Engine + router (Decisions)     → saved to history
  → interview sheet             → Gate (plain code: trust, what's been told) → facts
  (every fact quotes            avatar: lip sync, face follows mood
   its source)
```
**The voice model never sees the full case.** It only receives the facts the gate releases each turn, so selective disclosure is enforced by code, not by instructions. Details: [architecture](docs/architecture.md), and the in-app slide at `/core`.

## Quick start
Requires Node 26, npm 12 and Docker (for the local database).
```bash
make install
cp .env.example .env   # set OPENAI_API_KEY; DATABASE_URL already points at the local database
make db                # Postgres in Docker (localhost:5432)
make api               # backend, http://localhost:3000 (runs migrations, seeds the 7 cases on first start)
make web               # frontend, http://localhost:4200 (second terminal)
```
- **Data:** cases, custom personalities and finished interviews are stored in Postgres and survive restarts. `make down` stops the database and keeps its data.
- **No database:** without `DATABASE_URL` the API still runs, but keeps everything in memory.

All commands: [AGENTS.md → Stack & commands](AGENTS.md#stack--commands).

## Deploy
Railway: one service built from the root `Dockerfile` (the API also serves the web build) plus Railway Postgres. Service variables: `OPENAI_API_KEY` and `DATABASE_URL` (a reference to the Postgres service). Pushes to `main` deploy automatically. See [architecture](docs/architecture.md).

## Pages
| Route | What |
|---|---|
| `/home` | Practice at a glance: last interview, progress, insights, where to next |
| `/cases` | Patient library, build a patient, walk in blind |
| `/consultation/:caseId` | Door note: choose a personality, check the microphone, optionally reveal the case |
| `/interview/:caseId` | The interview room: avatar, captions, notes, coverage and behaviour |
| `/feedback`, `/history` | Review of an interview, and every past interview |
| `/personalities` | Built-in and custom personalities |
| `/core`, `/thanks` | Pitch slides (how it works, closing) |

## Repo structure
```
apps/api/          NestJS backend: realtime, engine (patient), gate, case-engine, feedback, interviews, database
apps/web/          Angular frontend: home, library, door note, interview room, feedback, history, 3D avatar
packages/shared/   TypeScript contracts shared by api + web
data/cases/        seed cases (planned interview sheets, loaded into Postgres when missing)
docs/              challenge, architecture (incl. decisions), modules, contracts, plans
```

## Docs
- [Challenge](docs/challenge.md) · [Architecture](docs/architecture.md) · [Contracts](docs/contracts.md) · [Decisions](docs/architecture.md#decisions) · [Learnings](LEARNINGS.md)
- Modules: [Voice Pipeline](docs/modules/voice-pipeline.md) · [Patient Engine](docs/modules/patient-engine.md) · [Gate Engine](docs/modules/gate-engine.md) · [Case Engine](docs/modules/case-engine.md) · [Feedback Engine](docs/modules/feedback-engine.md) · [Realtime Avatar](docs/modules/realtime-avatar.md) · [Frontend](docs/modules/frontend.md)
- For AI agents: [AGENTS.md](AGENTS.md)

## Team
| Member | Modules |
|---|---|
| Ege Dogu Kaya | Voice Pipeline, Patient Engine, Gate Engine, Live Coach |
| Burak Ayaz | Realtime 3D Avatar, Case Engine, Feedback Engine |
