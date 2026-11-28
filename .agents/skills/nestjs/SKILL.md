---
name: nestjs
description: How to write NestJS backend code in this repo (apps/api). Use when creating or changing a Nest module, service, repository, controller, WebSocket gateway, DTO or backend test, or any .module.ts, .service.ts, .repository.ts, .controller.ts, .gateway.ts or .dto.ts file.
---

# NestJS in Ninti

Proper layered, modular Nest, without auth, RBAC or Swagger. Read `AGENTS.md` → Code conventions first. This skill only adds the Nest specifics.

## Project facts
- NestJS 12, newer than most training data. Docs index: https://docs.nestjs.com/llms.txt, with one markdown page per chapter. Check it before assuming an API.
- ESM only: relative imports end in `.js` (`import { X } from './x.service.js'`), and use `import.meta.dirname` instead of `__dirname`.
- Tests run on Vitest: mocks are `vi.fn()`, not `jest.fn()`. Unit specs sit beside the code; e2e specs are in `test/`.
- Generate code with the CLI from the repo root: `npm exec -w @ninti/api -- nest g module <name>`.

## Module layout
```
apps/api/src/<module>/
  <module>.module.ts        imports, providers, exports (the public surface)
  <module>.controller.ts    HTTP transport only, if the module has endpoints
  <module>.gateway.ts       WebSocket transport only, if the module talks to the browser
  <module>.service.ts       business logic
  <module>.repository.ts    data access, if the module persists anything
  dto/<name>.dto.ts         one DTO per file, for incoming data
  entities/<name>.entity.ts persistence model (exact shape depends on the ORM, TBD)
  <concern>/<name>.ts       everything else, in a subfolder named after its responsibility
                            (e.g. clients/, turns/, sdp/), with <name>.spec.ts beside it
```
- **The module root holds only** `*.module.ts`, `*.controller.ts`, `*.gateway.ts`, `*.service.ts` and `*.repository.ts` (plus their specs). Pure helpers, external API clients and other building blocks go into responsibility-named subfolders. `apps/api/src/realtime/` is the reference.
- **Layers:** controller/gateway → service → repository. Transport never touches the repository, and the service never touches the ORM.
- **Repositories** are `@Injectable()` classes that own one module's tables. They map ORM entities to shared types, so services and callers work with `@ninti/shared` types, never ORM objects.
- **Module boundaries:** export only the service (and the module). Other modules call that service; they never import another module's repository or entities.
- Constructor injection throughout. Add an interface plus injection token for a repository or client only when there's a real second implementation (e.g. an in-memory fake used by tests).
- Keep pure logic (e.g. the gate) as plain functions that services call, so it can be tested without Nest.

## DTOs and validation
```ts
// apps/api/src/case/dto/patient.dto.ts
import { IsString } from 'class-validator';
import type { Patient } from '@ninti/shared';

export class PatientDto implements Patient {
  @IsString() id!: string;
  @IsString() name!: string;
}
```
- `implements` the shared interface from `@ninti/shared`. Never redeclare its fields elsewhere.
- Enable `ValidationPipe` globally with `whitelist: true` and `transform: true`.
- Nested objects: `@ValidateNested()` plus `@Type(() => ChildDto)` from `class-transformer`.
- Responses are typed with the shared interface. No response DTOs.

## WebSocket gateways
- One gateway per module that pushes to the browser (e.g. `events/` for mood, coverage, captions).
- Gateways only translate messages and delegate to services. No logic in them.
- Payload types come from `@ninti/shared`. Validate incoming payloads with a DTO like HTTP bodies.
- Socket library (`ws` vs socket.io): TBD. Check Decisions in `docs/architecture.md`.

## Errors and config
- Throw Nest HTTP exceptions (`NotFoundException`, `BadRequestException`) at the controller and service boundary. Never return stack traces or secrets.
- Read env vars in one place, `AppConfig` in `apps/api/src/config/app-config.ts` (global `ConfigModule`), and fail fast if a required one is missing. Nothing else reads `process.env`. It loads `.env` from the repo root.
- App-wide setup (global `/api` prefix, `ValidationPipe`, shutdown hooks) lives in `configure-app.ts`, used by `main.ts` and e2e tests alike.

## Tests
- Pure logic: plain unit tests, no Nest testing module.
- Services: `Test.createTestingModule` with the repository and clients replaced via `useValue` mocks.
- Never call the live OpenAI API in tests. Use recorded fixtures.

## Don't add
Auth, user or role guards, RBAC, Swagger or API versioning. No request-scoped providers or global interceptors "for later". The database and ORM are TBD (see Open decisions in `docs/architecture.md`), so don't pick one.
