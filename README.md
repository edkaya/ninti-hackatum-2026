# Ninti: VIP (Virtual Interview Patient)

A virtual patient medical students can talk to by voice to practise history-taking. Built for the **Avelios challenge at HackaTUM 2026**.

The patient has a medical background story, a distinct personality and emotion in the voice. Like a real patient, it reveals facts only when the student asks the right questions. A 3D avatar lip-syncs in the browser. After the interview, the student gets feedback on what they covered, what they missed, and how they communicated.

**How it works:** OpenAI GPT Realtime handles the voice but never sees the full case. A server-side disclosure gate decides before every reply which facts the patient may say, so selective disclosure and consistency are enforced by construction. See [architecture](docs/architecture.md).

## Quick start
```bash
make install
cp .env.example .env   # fill in OPENAI_API_KEY etc.
make db                # Postgres in Docker; seed cases load on the API's first start
make api               # backend,  http://localhost:3000
make web               # frontend, http://localhost:4200 (second terminal)
```
Deploy: Railway, one service from the root `Dockerfile` (API serving the web build) plus Postgres; see [architecture](docs/architecture.md).

All commands: [AGENTS.md → Stack & commands](AGENTS.md#stack--commands). Requires Node 26 and npm 12.

Open the web app to browse and manage cases. Open a case to read its door note, enter the interview room, and review your notes afterward. See [Frontend](docs/modules/frontend.md) for the routes and UI setup (Spartan + Tailwind).

## Repo structure
```
apps/api/          NestJS backend (realtime, patient engine, gate, case, coach, feedback)
apps/web/          Angular frontend (interview UI, 3D avatar)
packages/shared/   TypeScript contracts shared by api + web
data/cases/        seed case sheets (JSON, loaded into Postgres)
data/evals/        scripted test conversations
docs/              challenge, architecture (incl. decisions), modules, contracts, plans
```

## Docs
- [Challenge](docs/challenge.md)
- [Architecture](docs/architecture.md) · [Contracts](docs/contracts.md)
- Modules: [Voice Pipeline](docs/modules/voice-pipeline.md) · [Patient Engine](docs/modules/patient-engine.md) · [Gate Engine](docs/modules/gate-engine.md)
- [Decisions](docs/architecture.md#decisions) · [Learnings](LEARNINGS.md)
- For AI agents: [AGENTS.md](AGENTS.md)

## Team
| Member | Modules |
|---|---|
| Ege Dogu Kaya | Voice Pipeline, Patient Engine, Gate Engine, Live Coach |
| Burak Ayaz | Realtime 3D Avatar, Case Engine, Feedback Engine |
| TBD | Angular app shell, Evaluation + Inspector view |
