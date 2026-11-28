# 0003: Avatar voices

Goal: hear a voice matched to the selected patient's gender and age group at the start of the consultation.
Owner: Burak Ayaz. Judging: naturalness and personality. Status: implemented.

## Research

- [VERIFIED: user-supplied avatar list] The seven presets have known ages and gender cues.
- [VERIFIED: realtime.service.ts and openai-calls.client.ts] Call creation and sideband setup both configure output voice.
- [CITED: https://developers.openai.com/api/docs/guides/realtime-conversations#voice-options] Built-in voices are selected at session creation and fixed after the first audio output. Gender and age impressions are subjective defaults.

## Tasks

1. Pass the selected avatar with the SDP offer and validate the avatar name against the server's profile table. Preserve the configured fallback for callers without an avatar.
2. Use one resolved voice for call creation and sideband configuration. Verify mappings, the age cutoff, invalid names, and production compilation without a paid call.

## Out of scope

Voice preview, voice cloning, mid-call changes and Case Engine persistence. Voice selection adds no per-turn work.

## Verification

API and web tests passed, including the voice mappings and offer validation. The API type check and production web build passed. Live listening is pending.
