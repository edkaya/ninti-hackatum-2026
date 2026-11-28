# Learnings

Append-only log of non-obvious things we learned the hard way. Newest at the top.
Format: **date · area** then the problem, the fix or workaround, and a link or file if useful. Keep each entry to 2–4 lines.

### 2026-11-28 · OpenAI Realtime API (research, see docs/plans/0001)
- Transcription runs asynchronously and "may come before or after the Response events", and no latency figure is documented. Our gate waits for it, so measure it. [developers.openai.com/api/reference/resources/realtime/server-events]
- `response.create.instructions` overrides the session instructions for that response only, so send the full persona plus allowed facts every turn. Changing instructions lowers the cache hit rate. [client-events reference; guides/realtime-costs]
- Voice can't change after the first audio response, so set it per patient when the call is created. [client_secrets reference]
- Session config minted into an ephemeral token can be overridden by the client. The sideband historically required the same key that created the call. [client_secrets reference; community.openai.com/t/1396002]
- Firefox WebRTC drops on the user's second turn, so demo in Chrome. The sideband `ws` can drop during silence through the client's ping timeout. [community.openai.com/t/1380257, /t/1368689]

### 2026-11-28 · @ninti/shared is types only
Node won't run TypeScript from a package, so a shared package with runtime values needs a build step (`dist/`) and a watcher.
We avoid that by keeping `packages/shared` types-only: `exports` has only a `types` condition pointing at `src/index.ts`, and both apps use `import type`, which compiles away. Verified: the Nest and Angular builds both type-check against it, no shared code is emitted into `apps/api/dist`, and a value import would fail at runtime.

### 2026-11-28 · npm 12 install scripts
npm 12 blocks dependency install scripts by default (esbuild, lmdb, msgpackr-extract, @parcel/watcher, fsevents were blocked). Build, tests and dev servers still work with them blocked. Review with `npm install-scripts ls`, and only approve (`npm install-scripts approve <pkg>`) if something actually breaks.

<!--
### 2026-11-28 · auth
Problem: OAuth callback failed locally because the provider rejects `127.0.0.1`.
Fix: use `localhost:3000` in both the provider console and `.env`.
-->
