# Learnings

Append-only log of non-obvious things we learned the hard way. Newest at the top.
Format: **date · area** then the problem, the fix or workaround, and a link or file if useful. Keep each entry to 2–4 lines.

### 2026-11-28 · Give the voice model meanings, not lines
A fixed fallback sentence in the `recall` result ("Hmm, I'm not sure. I haven't really paid attention to that.") was read out almost verbatim on every unknown question, which sounded robotic and overwhelming. The realtime model "closely follows sample phrases". Return the meaning plus a style ("a few words, worded differently each time") and let her phrase it. The same applies to any scripted text we pass to her. [developers.openai.com/api/docs/guides/realtime-models-prompting; VERIFIED: user test 2026-11-28]

### 2026-11-28 · Greeting called `recall` with an invented question
With tools available during the greeting `response.create`, the model skipped the hello, imagined the doctor asking "what brings you in?", and called `recall` with it. The SDK's automatic follow-up then revealed the presenting complaint before the student said a word. Signature in the log: a ~350 ms response with no audio, then `Recall … [tool]`. Fix: `response.create` with `tool_choice: "none"` for the greeting (a per-response override). [client-events reference; VERIFIED: session log 2026-11-28]

### 2026-11-28 · Gate misses from transcripts and triggers
A real test: "…maybe for blood pressure" got the fallback. The fact's triggers only had generic medication questions, and the transcriber (`gpt-realtime-whisper`, `delay: minimal`) misheard the question. Fixes: (1) case authors add trigger questions for **each stage's specific content**, not just the topic; (2) the gate matches on the transcript **and** the voice model's `recall` argument (it hears the audio directly); (3) a question naming a later stage's content reveals that stage (ASPE tier D). If transcripts stay poor, try `OPENAI_TRANSCRIPTION_DELAY=low`; streaming partial transcripts only matter with `BARGE_IN=words`. [VERIFIED: session log 2026-11-28, gate/decision/decide.spec.ts]

### 2026-11-28 · Patient Engine research gotchas
- **SDK guardrails:** `outputGuardrails` in `@openai/agents-realtime` 0.22.0 cancel the reply on a trip and inject a **user** message telling the model to apologise. That breaks a role-play character and pollutes history, and on WebRTC it doesn't clear `output_audio_buffer`. Build your own verifier on `response.output_audio_transcript.done`. [SDK guardrail.ts, openaiRealtimeBase.ts]
- **No temperature:** the GA Realtime API has removed `temperature` ("higher temperatures result in audio abberations"). Steer with prompting. [developers.openai.com/blog/realtime-api]
- **Instruction changes cost caching:** changing instructions mid-session busts the prompt cache, so keep mood `session.update`s rare. Return tool results as a JSON envelope rather than "repeat exactly". [realtime-costs, realtime-models-prompting]
- **TalkingHead moods:** `setMood()` accepts only `neutral, happy, angry, sad, fear, disgust, love, sleep` and throws on anything else. Its `getMood()` doesn't reflect `setMood`, so track the mood yourself. [met4citizen/TalkingHead talkinghead.mjs]

### 2026-11-28 · Case sources, licences and LLM-patient risks (research)
- **Licences:** usable: AgentClinic MedQA cases (MIT), ACI-Bench conversations (CC BY 4.0), Synthea (Apache 2.0, but its sample zips have no licence), RxNav (public, no key). Not usable: MIMIC-IV (credentialed access) and NEJM case records (copyright). ASPE's case template is free for education with attribution; the SEGUE checklist is all rights reserved. Details in `docs/modules/case-engine.md`.
- **Risks:** a GPT simulated patient invented answers for 56% of questions its script didn't cover. Give it explicit fallbacks ("anything medical not in the script is a negative"). Physicians judged only 68% of LLM-generated cases accurate; validate them and fix demographics through filters rather than letting the model choose.

### 2026-11-28 · Tool preambles break character
gpt-realtime models speak a "preamble" before tool calls by default, styled to "describe the action". Our patient said "let's check my notes" before `recall`. For a character that answers from memory, say in the prompt not to speak before the (instant) tool call and never to mention notes, records or looking things up. The guide itself says to skip preambles when "the tool call is lightweight". [developers.openai.com/api/docs/guides/realtime-models-prompting, "Use preambles intentionally"]

### 2026-11-28 · Use a headset
With laptop speakers the patient's voice leaked into the mic and caused self-interruptions and restarts that no software setting fully fixed. With a headset, the same setup (supervisor mode, `BARGE_IN=server`, `server_vad` 0.8/700 ms, greeting guard) had no false interruptions and 360–460 ms reply latency. Demo with a headset and set `OPENAI_NOISE_REDUCTION=near_field`. [VERIFIED: session logs 2026-11-28]

### 2026-11-28 · Greeting echo at call start
In the first seconds of a WebRTC call, echo cancellation hasn't adapted. The patient's greeting leaks into the mic, VAD fires, and with auto-replies she answers her own echo ("stops and starts again", the new reply sounding mid-sentence). Fix, as reported in the OpenAI community: send `session.update` with `turn_detection: null` before the greeting `response.create`. On `output_audio_buffer.stopped`, send `input_audio_buffer.clear` and restore turn detection. `session.update` only changes the fields you send. LiveKit has the same guard as `aec_warmup_duration` (3 s). The Python Agents SDK realtime docs ship no browser WebRTC + sideband example, and their `RealtimePlaybackTracker` is for server-side playback only. [client-events reference (session.update); community.openai.com/t/1374074; github.com/openai/openai-agents-python/tree/main/docs/realtime]

### 2026-11-28 · Auto-replies interrupted by their own question's transcript
With `create_response: true` the reply starts on commit, before the student's transcript is ready, so the question's `…transcription.completed` arrives while the patient answers. A guard that treats "words while she talks" as barge-in cut off every reply about a second in. Only utterances whose `input_audio_buffer.speech_started` (it carries `item_id`) fired while she was talking may interrupt. Also seen: VAD reporting 9 s of "speech" during her reply, which is her voice leaking from the speakers. Ignore candidates whose words mostly match her live transcript (`response.output_audio_transcript.delta`), and prefer a headset. [VERIFIED: session log 2026-11-28; server-events reference]

### 2026-11-28 · Turn-taking best practices (research)
- **Frameworks own the barge-in decision.** LiveKit: interruption needs `min_duration` 0.5 s and/or `min_words`, and a false interruption **pauses** playout and resumes after `false_interruption_timeout` 2.0 s instead of cancelling. It also has `aec_warmup_duration` 3.0 s, which ignores interruptions while echo cancellation settles. Pipecat: `MinWordsUserTurnStartStrategy(min_words=3)` while the bot speaks. Vapi: `acknowledgementPhrases` ("okay", "uh-huh", …) are ignored. [docs.livekit.io/reference/agents/turn-handling-options; docs.pipecat.ai/pipecat/fundamentals/interruptions; docs.vapi.ai/customization/voice-pipeline-configuration]
- **OpenAI:** to own interruptions, set `interrupt_response: false`, then `response.cancel` followed by `output_audio_buffer.clear` (WebRTC/SIP), which also truncates. Don't send `conversation.item.truncate` with a playback time you guessed. To stay silent, use a no-op `wait_for_user` tool; an Agents SDK tool can return `backgroundResult(...)` so no new reply starts. `server_vad` `threshold` (default 0.5) can be raised for noisy rooms; `semantic_vad` has none. [developers.openai.com/api/docs/guides/realtime-conversations; …/realtime-models-prompting; client-events reference]
- **Unconfirmed:** whether `gpt-realtime-whisper` transcript deltas arrive before `speech_stopped` in a conversation session. Community reports for older models say no. Check with `REALTIME_LOG_EVENTS=true`.

### 2026-11-28 · Agents SDK cancels replies on every cough (sideband)
`OpenAIRealtimeWebSocket` (0.22.0) handles `input_audio_buffer.speech_started` itself and calls `interrupt()`, which sends `response.cancel` + `conversation.item.truncate` whenever `interrupt_response` is false. It assumes it plays the audio. As a sideband on a WebRTC call, that means any VAD trigger (a cough) cancels the patient, whatever your own logic does. Fix: subclass the transport and override `interrupt()` with a no-op (`realtime/clients/sideband-transport.ts`); the SDK comments invite overriding (see their Twilio transport). Check this first when an SDK upgrade changes interruption behaviour. [VERIFIED: node_modules/@openai/agents-realtime/dist/openaiRealtimeWebsocket.js:352, 573–616]

### 2026-11-28 · Background noise interrupting the patient
With `interrupt_response: true`, any sound the VAD takes for speech (a cup, a cough) cancels the patient's reply instantly. Our first fix, interrupting after the VAD had reported speech for 400 ms, made it worse. `speech_started → speech_stopped` isn't speech duration: end-of-turn detection waits for silence and, with low eagerness, can take seconds, so a cough still counted as long speech. Interrupt on **words** instead: partial transcripts (`…transcription.delta`, streamed by `gpt-realtime-whisper` with `delay`), ignoring empty text and acknowledgements. Also, a cancelled reply must not trigger a new reply by itself, or the patient "starts over" after a cough. `noise_reduction` (`far_field`/`near_field`) filters audio before VAD. [developers.openai.com/api/docs/guides/realtime-transcription; …/realtime-vad; client_secrets reference]

### 2026-11-28 · Gated replies and async transcription
With `create_response: false`, replying on every `…transcription.completed` gives stale double answers. A transcript can arrive after the student has started speaking again (transcription is asynchronous), and a 1 s pause splits one question into two committed items. Reply only when the student isn't speaking and every committed item has its transcript, then combine them. Track replies by `response.id`, because a cancelled reply's `response.done` can arrive after the next one starts. Default `semantic_vad` eagerness (`auto` = `medium`) cut students off mid-sentence; `low` waits longer when speech sounds unfinished. [developers.openai.com/api/reference/resources/realtime/server-events; …/guides/realtime-vad]

### 2026-11-28 · Agents SDK sideband attach
`RealtimeSession.connect({ callId })` sends its own `session.update`, so turn detection, transcription and voice must be passed in the session's `config`, not only at call creation. Wait for `session.updated` with your instructions before answering the browser, and check `audio.input.turn_detection.create_response === false` there. `openai.realtime.calls.create()` returns the raw `Response`, and the call ID is in its `Location` header. [VERIFIED: live call; reference: openai-agents-js v0.22.0 examples/realtime-server-controlled]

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

## Changing instructions mid-call: `session.updateAgent`, not `transport.updateSessionConfig` (2026-11-28)
`RealtimeSession.updateAgent(agent)` rebuilds the `session.update` from the session's own config (audio, turn detection, voice) plus the agent's instructions and tools. `transport.updateSessionConfig(partial)` merges the partial with the SDK's *defaults*, which can silently reset turn detection or tools. Every instructions change resets the prompt cache, so do it only on a real mood change. Source: `node_modules/@openai/agents-realtime/dist/realtimeSession.js` (`updateAgent`, `#getSessionConfig`) and `openaiRealtimeBase.js` (`updateSessionConfig`), v0.22.0.

## PrimeNG 22 is commercial ("Invalid PrimeUI License"); Spartan CLI setup (2026-11-28)
- PrimeNG 22 and primeicons ship under the PrimeUI license (`node_modules/primeng/LICENSE.md`): a key is required, a missing key shows a red "Invalid PrimeUI License" banner (`primeng/license`), and removing the check is forbidden. Older majors carry the same license and don't support Angular 22. We moved to Spartan.
- The Spartan CLI is an Nx generator run through the Angular CLI. Pass options in kebab-case (`--styles-entry-point`, not `--stylesEntryPoint`). Without `apps/web/components.json` the `ui` generator prompts interactively and hangs in a non-interactive shell. `init` pinned `@angular/cdk` to `22.0.0`; align it with Angular (`^22.3.0`).
- Tailwind 4 does not process Sass, so its entry is a separate `src/tailwind.css` listed before `styles.scss` in `angular.json`. Preflight resets heading weights and list styles; app styles must set them explicitly.

## Interview-sheet planner: embeddings + "not in case" anchors beat word overlap (2026-11-28)
Spike 001 (`spikes/001-case-interview-planner/`): a `gpt-5.5` planner (strict JSON schema, about 40 s and 4k tokens per case, offline) turned a MedQA row and the Avelios brief into staged, trust-gated facts with 12+ phrasings each, all traceable to source quotes. On 26 held-out student questions: today's gate 42%, planned sheet + word overlap 62%, + embeddings (`text-embedding-3-small`) 85%, + anchors for uncovered history topics 92%. Without anchors, embeddings answer out-of-case questions with the nearest wrong fact (alcohol → smoking). Vague follow-ups ("does anything make it better or worse?") still need conversation context.

## Anchor coverage threshold: keep 0.8 (2026-11-28)
"Not in case" anchors are dropped when a case phrasing is at least this similar. At 0.7, Avelios's medication phrasings swallowed the allergy anchor and "Any allergies to medicines?" revealed the blood-pressure tablets; at 0.8, MedQA #1 instead falls back on "illnesses in the past?" although it has a past-history fact. A fallback is safer than a wrong fact. Source: live replay of `spikes/001-case-interview-planner/questions.json` through `FactMatcher` + `decide`.

## Decisions API for fact routing: split probabilities on compound questions (2026-11-28)
`POST /v1/decisions` (`gpt-6-luna`, typed `choice` answers with probabilities) routed questions to facts at p50 about 275 ms and handled context and "nearby topic" traps that embeddings fail. A compound question ("chest pain or shortness of breath?") splits the probability across two facts, so a single high threshold drops both; use ≥ 0.25 within 0.35 of the best for probabilities. Sources: https://developers.openai.com/api/docs/guides/decisions, `spikes/002-decisions-disclosure/`.

## Realtime transcription: pin the language (2026-11-28)
Without `language`, `gpt-realtime-whisper` transcribed a mumbled English phrase as Swedish ("Jag är inte sorry"), which then went to the gate. `audio.input.transcription.language: 'en'` is supported by `@openai/agents-realtime` 0.22 (`RealtimeInputAudioTranscriptionConfig`).

## Route on the transcript, but re-route with the model's reading when it finds nothing (2026-11-28)
Routing as soon as `input_audio_transcription.completed` arrives hides the Decisions call behind the model's tool call, but the raw transcript can be garbled ("I bring you in today" for "What brings you in today?") and the router then says "none". `recall` re-routes with the voice model's own reading of the question when the early result found nothing. Also: the router answered "what do you think it is?" and "how does it affect your life?" with "none" until the prompt said explicitly that those mean the patient's own view, even when it is vague.

## `nest start --watch` left port 3000 taken (2026-11-28)
Without a shutdown handler, the old API process stayed alive on restart because long-lived connections (a call's SSE event stream, the OpenAI sideband socket) kept it running, so the new process hit EADDRINUSE. `main.ts` now handles SIGTERM/SIGINT: `closeAllConnections()` on the HTTP server, `app.close()`, and a forced exit after 1.5 s. Measured exit on SIGTERM: 0.14 s.
