# 0002: Voice stack evaluation

**Question:** Should Ninti move off OpenAI Realtime (speech-to-speech, WebRTC + sideband, `recall` tool gate) to another framework or provider for more natural turn-taking?
**Judging criteria touched:** naturalness, emotion in the voice, working demo. · **Owner:** Ege Dogu Kaya · **Status:** decided: keep the current stack (2026-11-28)

## Baseline (measured)
OpenAI Realtime `gpt-realtime-2.1-mini`, supervisor mode, `BARGE_IN=server`, `server_vad` 0.8/700 ms, greeting guard, **headset**:
- first audio **360–460 ms** after the student stops speaking
- no false interruptions
- the gate stays server-side via `recall`

Open issues are prompt-level (tool preambles, fixed) and the real gate (not built yet). [VERIFIED: session logs 2026-11-28, plan 0001]

## Options
| Option | What it would fix | Cost | Gate | Emotion in voice | Verdict |
|---|---|---|---|---|---|
| **OpenAI Realtime, tuned (current)** | Already fixed what we measured: noise via threshold + headset, echo via greeting guard | ~0 | ✅ `recall` on our server | ✅ native speech-to-speech | **Keep** |
| **LiveKit Agents + OpenAI Realtime** | Adaptive interruption (backchannels vs real barge-in, "86% precision and 100% recall"), resume after a false interruption, multimodal turn detector | New LiveKit Cloud account (free tier: 1,000 agent-min/month, 5 concurrent sessions), separate agent worker, ~2–3 days. OpenAI's turn detection must be off (`turnDetection: null` by hand in Node). Several features are Python-only. Extra media hops with unmeasured latency. | ✅ tools run in our Node worker | ✅ same model | **Fallback spike (1 day)** only if turn-taking regresses on a headset |
| **Deepgram Voice Agent (+ Flux STT)** | Strong end-of-turn detection (Flux, ~260 ms EOT), speculative replies held until the turn is confirmed | New account ($200 credit), $0.065–0.075/min, ~3–4 days. A cascade (STT → LLM → TTS), so the 260 ms is before LLM and TTS time. Server-side gate needs audio proxied through NestJS or a public function URL. | ✅ with `defer_until_eot: true` on `recall` | ⚠️ Aura-2 has "no expressivity dial"; Flux TTS emotion control is beta | **Skip** |
| **ElevenLabs Agents** | Proprietary turn-taking model, expressive voices | New account, $0.08/min plus LLM fees, ~3–4 days | ✅ via server tool | ✅ | **Skip**: same migration cost as Deepgram |
| **TEN framework** | Agent framework with OpenAI Realtime support; TEN VAD and Turn Detection models | Docker + Python + Go stack and an **Agora** account (Agora RTC replaces our WebRTC path); licence bans hosting on end-user devices and uses that compete with Agora; days of rewrite | ⚠️ would need re-implementing | ✅ (same model) | **Skip** |
| **TEN VAD (standalone, browser WASM)** | Lightweight VAD (277 KB web build), claims better precision than Silero | ~0.5–1.5 days, no npm package. Owning turn detection adds latency; no evidence it handles coughs or echo | n/a | n/a | **Optional spike** only if OpenAI VAD fails after tuning |
| **TEN Turn Detection** | Text-based end-of-turn model | 7–8B params, GPU host, English/Chinese only, adds a round trip per turn | n/a | n/a | **Skip** |
| **Pipecat** | Mature turn strategies (min words, smart turn) | Python backend | — | — | **Skip**: team is TypeScript-only |
| **OpenAI cascade with `gpt-4o-mini-tts`** | Tone steering through TTS instructions | The model "will shut down on January 6, 2027"; OpenAI points to `gpt-realtime-2.1-mini` | ✅ | ⚠️ | **Skip** |
| **theaifutureguy/Healthcare-AI-Voice-agent** | — | Partly broken 3-day demo using browser Web Speech + Gemini; AI plays the clinician, not the patient | — | — | **Not relevant** |

Sources: docs.livekit.io/agents/build/turns, livekit.com/blog/adaptive-interruption-handling, livekit.com/pricing, developers.deepgram.com (voice-agent-llm-models, voice-agent-speculative-replies, flux/quickstart, voice-agent-update-prompt), deepgram.com/pricing, elevenlabs.io/docs/agents-platform/overview, github.com/TEN-framework/ten-framework (README, LICENSE), github.com/TEN-framework/ten-vad, developers.openai.com/api/docs/guides/text-to-speech, github.com/theaifutureguy/Healthcare-AI-Voice-agent. Fetched 2026-11-28.

## Decision
Keep OpenAI Realtime with the `recall` gate. No alternative is clearly faster than 360–460 ms. Each means rewriting `realtime/` plus a new account, and the cascades (Deepgram, ElevenLabs) weaken the native emotional voice, which is a judged requirement.

## Revisit if
- Turn-taking problems come back **on a headset** after tuning `VAD_THRESHOLD` / `VAD_SILENCE_MS`. Then run a 1-day LiveKit Agents + OpenAI Realtime spike (adaptive interruption on LiveKit Cloud).
- The demo must run without a headset in a loud room. Consider push-to-talk first (cheap), then the LiveKit spike.
