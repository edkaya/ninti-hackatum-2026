# 0002: Realtime avatar migration

Goal: See the selected patient move and lip-sync in the consultation room.
Judging: naturalness and working demo. Owner: Burak Ayaz. Timebox: one implementation pass. Status: implemented, browser verification pending.

## Research

- [VERIFIED: angular-avatar/src/realtime-avatar.component.ts] The prototype uses TalkingHead, the HeadAudio worklet and model, and seven GLB presets with Harold as default.
- [VERIFIED: apps/web/src/app/core/realtime/realtime-call.ts] The interview already plays and exposes the remote audio stream.
- [VERIFIED: HeadAudio 1.1.0 modules/headaudio.mjs] The worklet has zero outputs and can analyse the stream independently of playback.

## Must-haves

The patient picker and viewer work before a call, the selection stays fixed during a call, and avatar failures leave voice usable. Keep rendering and audio analysis in a scoped service with separate component markup and styles.

## Tasks

1. Wire the consultation stream to the avatar service, migrate presets and assets, and build the Angular app. Verify that the default patient renders and the remote voice drives mouth shapes in a WebRTC consultation.
2. Check model switching and teardown, run the web tests, and document asset and audio ownership.

## Out of scope

The standalone text-to-speech UI, its signaling server, and case-specific mood events. No API or shared contract changes, additional OpenAI usage, or server-side turn latency.

## Development asset loading

Angular production builds handled file import attributes, but the dev server tried to parse the model binary as JavaScript. Both lip-sync files are now served from the web public directory.

## Open questions

The web tests and production build pass, and the build contains all seven GLBs, the worklet and the model. Headless Chrome did not expose a debugging port in this environment. Model switching, live lip sync and AV timing still need browser verification.
